/**
 * Native smoke test: the REAL @openai/agents SDK (0.23.x) + zod.
 *
 * Proves the provider SDK accepts our converted Hacker News tools and a
 * full agent loop executes end-to-end. The model turn is stubbed with the
 * SDK's own ScriptedModel, so no LLM API call and no API key is needed.
 * Network is stubbed too (global fetch -> canned Algolia response).
 *
 * Run: npm run test:smoke (or npm test, which includes *.smoke.js).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Agent, Runner } from "@openai/agents";
import {
  ScriptedModel,
  assistantMessage,
  functionCall,
  modelResponse,
} from "@openai/agents/testing";
import { Client } from "../src/client.js";
import { toOpenAIAgentsNativeTools } from "../src/providers/openai-agents.js";
import { hnSearchResponse, stubFetch } from "./helpers.js";

describe("Native OpenAI Agents smoke test (real @openai/agents)", () => {
  it("a real Agent accepts the converted Hacker News tools", async () => {
    const tools = new Client().toolkit("hackernews").tools;
    const nativeTools = await toOpenAIAgentsNativeTools(tools);
    assert.equal(nativeTools.length, 3);

    const agent = new Agent({
      name: "HN Scout",
      instructions: "Answer questions using Hacker News.",
      // The adapter returns unknown[] by design (provider SDKs are optional
      // deps); the runtime objects are the SDK's own FunctionTools.
      tools: nativeTools as never[],
    });
    assert.equal(agent.tools.length, 3);
    assert.deepEqual(
      agent.tools.map((t: { name: string }) => t.name),
      ["hackernews_search", "hackernews_top_stories", "hackernews_get_item"],
    );
  });

  it("Runner.run executes a scripted tool call end-to-end (no LLM, no key)", async () => {
    const seenUrls: string[] = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = stubFetch((url) => {
      seenUrls.push(url);
      return hnSearchResponse;
    });
    try {
      const tools = new Client().toolkit("hackernews").tools;
      const nativeTools = await toOpenAIAgentsNativeTools(tools);
      const model = new ScriptedModel([
        modelResponse([
          functionCall(
            "hackernews_search",
            { query: "AI agents", hitsPerPage: 5 },
            { callId: "call_1" },
          ),
        ]),
        modelResponse([
          assistantMessage("Top story: AI agents are taking over (123 points)."),
        ]),
      ]);
      const agent = new Agent({
        name: "HN Scout",
        instructions: "Answer questions using Hacker News.",
        model,
        tools: nativeTools as never[],
      });

      const result = await new Runner().run(
        agent,
        "What are the top stories about AI agents?",
      );

      assert.equal(
        result.finalOutput,
        "Top story: AI agents are taking over (123 points).",
      );
      // Two model turns: function call, then the final answer.
      assert.equal(model.calls.length, 2);
      // The tool really ran against the (stubbed) Hacker News API.
      assert.ok(
        seenUrls.some((u) => u.includes("hn.algolia.com/api/v1/search")),
        `expected an Algolia search call, saw: ${seenUrls.join(", ")}`,
      );
      // The second model turn received the tool result: the canned story
      // title is in its input.
      assert.match(
        JSON.stringify(model.calls[1].request),
        /AI agents are taking over/,
      );
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
