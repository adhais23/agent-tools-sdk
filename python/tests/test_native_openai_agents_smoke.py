"""Native smoke test: the REAL openai-agents SDK (0.26.x).

Proves the provider SDK accepts our converted Hacker News tools and a
simulated tool call executes end-to-end through the SDK's own dispatch
path (``FunctionTool.on_invoke_tool`` — the same entry point its Runner
calls). No LLM API call and no API key is needed. HTTP is stubbed by
patching the SDK's default HTTP client.

Run: PYTHONPATH=src python -m unittest discover -s tests -v
Skipped with a clear message when openai-agents is not installed.
"""

import asyncio
import json
import unittest
from unittest import mock

from agenttools import Client
from agenttools.providers.openai_agents import to_openai_agents_native_tools
from helpers import HN_SEARCH_RESPONSE, stub_http_client

try:
    from agents import Agent, FunctionTool

    HAS_AGENTS = True
except ImportError:  # pragma: no cover - missing optional dependency
    HAS_AGENTS = False


@unittest.skipUnless(
    HAS_AGENTS, "openai-agents not installed (pip install agenttools[openai-agents])"
)
class TestNativeOpenAIAgentsSmoke(unittest.TestCase):
    def test_agent_accepts_native_tools_and_tool_call_executes(self):
        tools = Client().toolkit("hackernews").tools
        native = to_openai_agents_native_tools(tools)
        self.assertEqual(len(native), 3)
        self.assertTrue(all(isinstance(t, FunctionTool) for t in native))

        # A real Agent from the provider SDK holds our converted tools.
        agent = Agent(
            name="HN Scout",
            instructions="Answer questions using Hacker News.",
            tools=native,
        )
        self.assertEqual(len(agent.tools), 3)
        self.assertEqual(
            [t.name for t in agent.tools],
            ["hackernews_search", "hackernews_top_stories", "hackernews_get_item"],
        )

        # Dispatch a simulated tool call through the SDK's own entry point.
        seen = []

        def handler(url, method, body):
            seen.append(url)
            return HN_SEARCH_RESPONSE

        stub = stub_http_client(handler)
        search = next(t for t in native if t.name == "hackernews_search")
        with mock.patch("agenttools.tool.default_http_client", stub):
            raw = asyncio.run(
                search.on_invoke_tool(None, json.dumps({"query": "AI agents"}))
            )
        result = json.loads(raw)
        self.assertEqual(result["totalHits"], 2)
        self.assertEqual(result["results"][0]["title"], "AI agents are taking over")
        self.assertTrue(any("hn.algolia.com" in url for url in seen))


if __name__ == "__main__":
    unittest.main()
