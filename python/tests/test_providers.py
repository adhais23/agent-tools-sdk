import sys
import unittest
from unittest import mock

from agenttools import Client
from agenttools.errors import AgentToolsError, ProviderNotInstalledError
from agenttools.providers import (
    PROVIDER_NAMES,
    convert_tools,
    to_provider_native_tools,
    to_provider_tools,
)
from agenttools.providers.anthropic import to_anthropic_schema
from agenttools.providers.autogen import to_autogen_schema
from agenttools.providers.gemini import to_gemini_schema
from agenttools.providers.openai_agents import to_openai_agents_schema
from helpers import HN_SEARCH_RESPONSE, stub_http_client


def hn_tools():
    return Client().toolkit("hackernews").tools


class TestProviderRegistry(unittest.TestCase):
    def test_knows_all_nine_providers(self):
        self.assertEqual(
            sorted(PROVIDER_NAMES),
            [
                "anthropic",
                "autogen",
                "crewai",
                "gemini",
                "langchain",
                "langgraph",
                "llamaindex",
                "openai-agents",
                "vercel",
            ],
        )

    def test_convert_tools_rejects_unknown_provider(self):
        with self.assertRaises(AgentToolsError) as ctx:
            convert_tools(hn_tools(), "nope")
        self.assertEqual(ctx.exception.code, "UNKNOWN_PROVIDER")
        self.assertIn("Supported providers", str(ctx.exception))


class TestSchemaConversion(unittest.TestCase):
    def test_openai_agents_function_definitions(self):
        defs = to_openai_agents_schema(hn_tools())
        self.assertEqual(len(defs), 3)
        self.assertEqual(defs[0]["type"], "function")
        self.assertEqual(defs[0]["name"], "hackernews_search")
        self.assertEqual(defs[0]["parameters"]["required"][0], "query")

    def test_anthropic_input_schema(self):
        defs = to_anthropic_schema(hn_tools())
        self.assertEqual(defs[0]["name"], "hackernews_search")
        self.assertIn("input_schema", defs[0])

    def test_gemini_uppercase_types(self):
        defs = to_gemini_schema(hn_tools())
        params = defs[0]["parameters"]
        self.assertEqual(params["type"], "OBJECT")
        self.assertEqual(params["properties"]["query"]["type"], "STRING")
        self.assertEqual(params["properties"]["hitsPerPage"]["type"], "INTEGER")

    def test_autogen_function_wrapper(self):
        defs = to_autogen_schema(hn_tools())
        self.assertEqual(defs[0]["type"], "function")
        self.assertEqual(defs[0]["function"]["name"], "hackernews_search")

    def test_convert_tools_works_for_every_provider(self):
        for provider in PROVIDER_NAMES:
            defs = convert_tools(hn_tools(), provider)
            self.assertEqual(len(defs), 3, provider)


class TestExecuteDispatcher(unittest.TestCase):
    def test_routes_tool_call_to_right_tool(self):
        client = Client(http_client=stub_http_client(lambda u, m, b: HN_SEARCH_RESPONSE))
        tools = client.toolkit("hackernews").tools
        bundle = to_provider_tools(tools, "anthropic", http_client=client.http_client)
        result = bundle["execute"]("hackernews_search", {"query": "agents"})
        self.assertEqual(result["results"][0]["title"], "AI agents are taking over")

    def test_dispatcher_unknown_tool(self):
        bundle = to_provider_tools(hn_tools(), "anthropic")
        with self.assertRaisesRegex(Exception, 'Tool "nope" not found'):
            bundle["execute"]("nope")


class TestNativeWrappersDegrade(unittest.TestCase):
    def test_missing_sdk_raises_error_naming_package(self):
        # (provider, package named in the error, top-level module to hide)
        cases = [
            ("openai-agents", "openai-agents", "agents"),
            ("langchain", "langchain-core", "langchain_core"),
            ("langgraph", "langchain-core", "langchain_core"),
            ("llamaindex", "llama-index", "llama_index"),
            ("vercel", "ai", None),
            ("crewai", "crewai", "crewai"),
            ("autogen", "pyautogen", "autogen"),
        ]
        for provider, package, module in cases:
            with self.subTest(provider=provider):
                # Simulate a missing SDK even when it is installed in the
                # dev environment (the native smoke test installs
                # openai-agents): hiding the module makes its import raise
                # ImportError, which the adapter converts.
                hide = {module: None} if module else {}
                with mock.patch.dict(sys.modules, hide):
                    with self.assertRaises(ProviderNotInstalledError) as ctx:
                        to_provider_native_tools(hn_tools(), provider)
                self.assertEqual(ctx.exception.code, "PROVIDER_NOT_INSTALLED")
                self.assertIn(package, str(ctx.exception))
                self.assertRegex(str(ctx.exception), r"Install it with|pip install|npm install")

    def test_anthropic_and_gemini_native_need_no_sdk(self):
        for provider in ("anthropic", "gemini"):
            with self.subTest(provider=provider):
                native = to_provider_native_tools(hn_tools(), provider)
                self.assertEqual(len(native), 3)


if __name__ == "__main__":
    unittest.main()
