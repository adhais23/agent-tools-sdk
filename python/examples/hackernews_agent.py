"""Hacker News agent example.

Asks "what are the top stories about AI agents today?" and answers it
with LIVE Hacker News data through AgentTools tools.

Two modes:
- Tools-only (default, no LLM key needed): calls the tools directly and
  prints the tool calls + a short answer built from the results.
- LLM loop: set OPENAI_API_KEY and the example runs a real function-calling
  loop against the OpenAI chat completions API, using the OpenAI adapter.

Run (from the python/ directory):
    PYTHONPATH=src python examples/hackernews_agent.py
"""

import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from agenttools import Client  # noqa: E402
from agenttools.providers import convert_tools, to_provider_tools  # noqa: E402

QUESTION = "What are the top stories about AI agents today?"


def main():
    client = Client(api_key=os.environ.get("AGENT_TOOLS_API_KEY"))
    session = client.session("demo-user")

    # One client, one way to get tools.
    tools = session.tools(toolkit="hackernews")
    print("Question: %s" % QUESTION)
    print("Tools available: %s" % ", ".join(t.slug for t in tools))

    # The same tools convert to any provider's format.
    anthropic_declarations = convert_tools(tools, "anthropic")
    print("(Same tools as Anthropic declarations: %d tools)" % len(anthropic_declarations))

    bundle = to_provider_tools(tools, "openai-agents")
    execute = bundle["execute"]

    if os.environ.get("OPENAI_API_KEY"):
        llm_loop(execute)
    else:
        tools_only_mode(execute)


def tools_only_mode(execute):
    """No LLM key needed: call the tools and answer from their results."""
    print("\n[tools-only mode — set OPENAI_API_KEY for a live LLM loop]\n")

    print('Tool call: hackernews_search({"query": "AI agents", "hitsPerPage": 5})')
    search = execute("hackernews_search", {"query": "AI agents", "hitsPerPage": 5})
    print("-> %d matching stories found.\n" % search["totalHits"])

    print("Tool call: hackernews_top_stories({\"hitsPerPage\": 5})")
    top = execute("hackernews_top_stories", {"hitsPerPage": 5})
    print("-> %d front-page stories.\n" % len(top["results"]))

    print(
        "Answer (from live Hacker News data, %s):"
        % datetime.now(timezone.utc).isoformat()
    )
    print("Top stories about AI agents right now:")
    for i, story in enumerate(search["results"], 1):
        print(
            "  %d. %s — %s points, %s comments (%s)"
            % (
                i,
                story["title"],
                story["points"],
                story["num_comments"],
                story["url"] or "no url",
            )
        )
    print("\nAlso on the front page right now:")
    for i, story in enumerate(top["results"], 1):
        print("  %d. %s — %s points" % (i, story["title"], story["points"]))


def llm_loop(execute):
    """Real function-calling loop against OpenAI (needs OPENAI_API_KEY)."""
    print("\n[LLM mode — OpenAI function calling]\n")
    client = Client()
    tools = client.session("demo-user").tools(toolkit="hackernews")
    declarations = convert_tools(tools, "openai-agents")

    messages = [
        {
            "role": "system",
            "content": "You answer questions using the Hacker News tools. "
            "Always call a tool before answering; cite story titles.",
        },
        {"role": "user", "content": QUESTION},
    ]

    for _turn in range(5):
        req = urllib.request.Request(
            "https://api.openai.com/v1/chat/completions",
            data=json.dumps(
                {
                    "model": "gpt-4o-mini",
                    "messages": messages,
                    "tools": declarations,
                }
            ).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer %s" % os.environ["OPENAI_API_KEY"],
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except Exception as exc:  # noqa: BLE001 - report and stop
            print("OpenAI API error: %s" % exc)
            sys.exit(1)
        message = data["choices"][0]["message"]
        messages.append(message)
        tool_calls = message.get("tool_calls") or []
        if not tool_calls:
            print("Answer:\n%s" % (message.get("content") or "(no answer)"))
            return
        for call in tool_calls:
            name = call["function"]["name"]
            args = json.loads(call["function"]["arguments"])
            print("Tool call: %s(%s)" % (name, json.dumps(args)))
            result = execute(name, args)
            print("-> %s..." % json.dumps(result)[:300])
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": call["id"],
                    "content": json.dumps(result),
                }
            )
    print("Stopped after 5 turns without a final answer.")


if __name__ == "__main__":
    main()
