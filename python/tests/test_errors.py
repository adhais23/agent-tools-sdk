import unittest

from agenttools.errors import (
    AgentToolsError,
    AuthenticationError,
    ConfigurationError,
    ProviderNotInstalledError,
    ToolExecutionError,
    ToolNotFoundError,
    ToolkitNotFoundError,
    ValidationError,
)


class TestErrorTaxonomy(unittest.TestCase):
    def test_every_error_is_agent_tools_error_with_stable_code(self):
        cases = [
            (AgentToolsError("x"), "AGENTTOOLS_ERROR"),
            (ConfigurationError("x"), "CONFIGURATION_ERROR"),
            (AuthenticationError("x"), "AUTHENTICATION_ERROR"),
            (ToolkitNotFoundError("gmail", ["hackernews"]), "TOOLKIT_NOT_FOUND"),
            (ToolNotFoundError("nope"), "TOOL_NOT_FOUND"),
            (ToolExecutionError("t", "boom"), "TOOL_EXECUTION_ERROR"),
            (ValidationError("t", "bad arg"), "VALIDATION_ERROR"),
            (
                ProviderNotInstalledError("p", "pkg", "pip install pkg"),
                "PROVIDER_NOT_INSTALLED",
            ),
        ]
        for err, code in cases:
            with self.subTest(code=code):
                self.assertIsInstance(err, AgentToolsError)
                self.assertIsInstance(err, Exception)
                self.assertEqual(err.code, code)
                self.assertEqual(type(err).__name__, err.__class__.__name__)

    def test_toolkit_not_found_lists_available_and_next_step(self):
        err = ToolkitNotFoundError("gmail", ["hackernews", "jsonplaceholder"])
        self.assertIn('Toolkit "gmail" not found', str(err))
        self.assertIn("hackernews, jsonplaceholder", str(err))
        self.assertIn("list_toolkits", str(err))
        self.assertEqual(err.available, ["hackernews", "jsonplaceholder"])

    def test_tool_not_found_suggests_discovery(self):
        err = ToolNotFoundError("nope", ["a", "b"])
        self.assertIn("search_tools", str(err))
        self.assertEqual(err.tool, "nope")

    def test_tool_execution_error_keeps_cause(self):
        cause = ValueError("root cause")
        err = ToolExecutionError("t", "boom", cause=cause)
        self.assertIs(err.cause, cause)
        self.assertIn('Tool "t" failed: boom', str(err))

    def test_provider_not_installed_names_package_and_command(self):
        err = ProviderNotInstalledError(
            "openai-agents", "openai-agents", "pip install openai-agents"
        )
        self.assertIn("openai-agents", str(err))
        self.assertIn("pip install openai-agents", str(err))
        self.assertEqual(err.provider, "openai-agents")
        self.assertEqual(err.package_name, "openai-agents")
        self.assertEqual(err.install_hint, "pip install openai-agents")


if __name__ == "__main__":
    unittest.main()
