/**
 * Hacker News agent example.
 *
 * Asks "what are the top stories about AI agents today?" and answers it
 * with LIVE Hacker News data through AgentTools tools.
 *
 * Two modes:
 * - Tools-only (default, no LLM key needed): calls the tools directly and
 *   prints the tool calls + a short answer built from the results.
 * - LLM loop: set OPENAI_API_KEY and the example runs a real function-calling
 *   loop against the OpenAI chat completions API, using the OpenAI adapter.
 *
 * Run:  npm run example
 *        (or: node dist/cjs/examples/hackernews-agent.js)
 */

import { Client } from "../src/index.js";
import { convertTools, toProviderTools } from "../src/providers/index.js";

const QUESTION = "What are the top stories about AI agents today?";

async function main(): Promise<void> {
  const client = new Client({ apiKey: process.env.AGENT_TOOLS_API_KEY });
  const session = client.session("demo-user");

  // One client, one way to get tools.
  const tools = await session.tools({ toolkit: "hackernews" });
  console.log(`Question: ${QUESTION}`);
  console.log(`Tools available: ${tools.map((t) => t.slug).join(", ")}`);

  // The same tools convert to any provider's format.
  const anthropicDeclarations = convertTools(tools, "anthropic");
  console.log(
    `(Same tools as Anthropic declarations: ${anthropicDeclarations.length} tools)`,
  );

  const { execute } = toProviderTools(tools, "openai-agents");

  if (process.env.OPENAI_API_KEY) {
    await llmLoop(execute);
  } else {
    await toolsOnlyMode(execute);
  }
}

/** No LLM key needed: call the tools and answer from their results. */
async function toolsOnlyMode(
  execute: (name: string, args?: Record<string, unknown>) => Promise<unknown>,
): Promise<void> {
  console.log("\n[tools-only mode — set OPENAI_API_KEY for a live LLM loop]\n");

  console.log('Tool call: hackernews_search({ query: "AI agents", hitsPerPage: 5 })');
  const search = (await execute("hackernews_search", {
    query: "AI agents",
    hitsPerPage: 5,
  })) as { totalHits: number; results: Array<Record<string, unknown>> };
  console.log(`-> ${search.totalHits} matching stories found.\n`);

  console.log("Tool call: hackernews_top_stories({ hitsPerPage: 5 })");
  const top = (await execute("hackernews_top_stories", {
    hitsPerPage: 5,
  })) as { results: Array<Record<string, unknown>> };
  console.log(`-> ${top.results.length} front-page stories.\n`);

  console.log(`Answer (from live Hacker News data, ${new Date().toISOString()}):`);
  console.log("Top stories about AI agents right now:");
  for (const [i, story] of search.results.entries()) {
    console.log(
      `  ${i + 1}. ${story.title} — ${story.points} points, ${story.num_comments} comments (${story.url ?? "no url"})`,
    );
  }
  console.log("\nAlso on the front page right now:");
  for (const [i, story] of top.results.entries()) {
    console.log(`  ${i + 1}. ${story.title} — ${story.points} points`);
  }
}

/** Real function-calling loop against OpenAI (needs OPENAI_API_KEY). */
async function llmLoop(
  execute: (name: string, args?: Record<string, unknown>) => Promise<unknown>,
): Promise<void> {
  console.log("\n[LLM mode — OpenAI function calling]\n");
  const client = new Client();
  const tools = await client.session("demo-user").tools({ toolkit: "hackernews" });
  const declarations = convertTools(tools, "openai-agents");

  const messages: Array<Record<string, unknown>> = [
    {
      role: "system",
      content:
        "You answer questions using the Hacker News tools. Always call a tool before answering; cite story titles.",
    },
    { role: "user", content: QUESTION },
  ];

  for (let turn = 0; turn < 5; turn++) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        tools: declarations,
      }),
    });
    if (!res.ok) {
      console.error(`OpenAI API error: HTTP ${res.status} ${await res.text()}`);
      process.exit(1);
    }
    const data = (await res.json()) as {
      choices: Array<{
        message: {
          role: string;
          content: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };
    const message = data.choices[0]?.message;
    if (!message) {
      console.error("OpenAI returned no message.");
      process.exit(1);
    }
    messages.push(message as unknown as Record<string, unknown>);

    if (!message.tool_calls?.length) {
      console.log(`Answer:\n${message.content ?? "(no answer)"}`);
      return;
    }
    for (const call of message.tool_calls) {
      const args = JSON.parse(call.function.arguments) as Record<string, unknown>;
      console.log(`Tool call: ${call.function.name}(${JSON.stringify(args)})`);
      const result = await execute(call.function.name, args);
      console.log(`-> ${JSON.stringify(result).slice(0, 300)}...`);
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }
  console.log("Stopped after 5 turns without a final answer.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
