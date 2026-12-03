"""Typed errors for the AgentTools SDK.

Every error raised by the SDK is an ``AgentToolsError`` with a stable
machine-readable ``code`` and a human-readable message that says what went
wrong and what to do about it.
"""


class AgentToolsError(Exception):
    """Base class for all AgentTools errors."""

    code = "AGENTTOOLS_ERROR"

    def __init__(self, message, code=None, cause=None):
        super().__init__(message)
        if code is not None:
            self.code = code
        self.cause = cause


class ConfigurationError(AgentToolsError):
    code = "CONFIGURATION_ERROR"


class AuthenticationError(AgentToolsError):
    code = "AUTHENTICATION_ERROR"


class ToolkitNotFoundError(AgentToolsError):
    code = "TOOLKIT_NOT_FOUND"

    def __init__(self, toolkit, available):
        super().__init__(
            'Toolkit "%s" not found. Available toolkits: %s. '
            "Use client.list_toolkits() to see what is installed, or register "
            "a custom toolkit with register_toolkit()."
            % (toolkit, ", ".join(available) or "(none)")
        )
        self.toolkit = toolkit
        self.available = list(available)


class ToolNotFoundError(AgentToolsError):
    code = "TOOL_NOT_FOUND"

    def __init__(self, tool, available=None):
        hint = (
            " Available tools: %s." % ", ".join(available)
            if available
            else ""
        )
        super().__init__(
            'Tool "%s" not found.%s Use session.tools() or '
            "client.search_tools() to discover tools." % (tool, hint)
        )
        self.tool = tool


class ToolExecutionError(AgentToolsError):
    code = "TOOL_EXECUTION_ERROR"

    def __init__(self, tool, message, cause=None):
        super().__init__('Tool "%s" failed: %s' % (tool, message), cause=cause)
        self.tool = tool


class ValidationError(AgentToolsError):
    code = "VALIDATION_ERROR"

    def __init__(self, tool, message):
        super().__init__(
            'Invalid arguments for tool "%s": %s' % (tool, message)
        )
        self.tool = tool


class ProviderNotInstalledError(AgentToolsError):
    code = "PROVIDER_NOT_INSTALLED"

    def __init__(self, provider, package_name, install_hint):
        super().__init__(
            'Provider "%s" needs the optional package "%s", which is not '
            "installed. Install it with: %s. The portable function "
            "declarations from to_%s_schema() work without it."
            % (provider, package_name, install_hint, provider.replace("-", "_"))
        )
        self.provider = provider
        self.package_name = package_name
        self.install_hint = install_hint
