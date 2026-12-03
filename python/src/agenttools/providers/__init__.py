"""Provider adapters — one per supported agent framework.

Every adapter has the same three operations:

- ``to_<provider>_schema(tools)`` — pure conversion to the provider's
  function declarations. Always works, no provider SDK needed.
- ``to_<provider>_tools(tools)`` — declarations + one ``execute(name, args)``
  dispatcher.
- ``to_<provider>_native_tools(tools)`` — the provider SDK's own tool
  objects. Raises ProviderNotInstalledError (naming the missing package)
  when the SDK is not installed.

Provider SDKs are optional dependencies — never hard-required.
"""

from __future__ import annotations

from ..errors import AgentToolsError
from . import (
    anthropic,
    autogen,
    crewai,
    gemini,
    langchain,
    langgraph,
    llamaindex,
    openai_agents,
    vercel,
)

PROVIDERS = {
    "openai-agents": {
        "name": "openai-agents",
        "package_name": "openai-agents",
        "install_hint": "pip install openai-agents",
        "to_schema": openai_agents.to_openai_agents_schema,
        "to_tools": openai_agents.to_openai_agents_tools,
        "to_native_tools": openai_agents.to_openai_agents_native_tools,
    },
    "anthropic": {
        "name": "anthropic",
        "package_name": "",
        "install_hint": "",
        "to_schema": anthropic.to_anthropic_schema,
        "to_tools": anthropic.to_anthropic_tools,
        "to_native_tools": anthropic.to_anthropic_native_tools,
    },
    "langchain": {
        "name": "langchain",
        "package_name": "langchain-core",
        "install_hint": "pip install langchain-core",
        "to_schema": langchain.to_langchain_schema,
        "to_tools": langchain.to_langchain_tools,
        "to_native_tools": langchain.to_langchain_native_tools,
    },
    "langgraph": {
        "name": "langgraph",
        "package_name": "langchain-core",
        "install_hint": "pip install langgraph langchain-core",
        "to_schema": langgraph.to_langgraph_schema,
        "to_tools": langgraph.to_langgraph_tools,
        "to_native_tools": langgraph.to_langgraph_native_tools,
    },
    "llamaindex": {
        "name": "llamaindex",
        "package_name": "llama-index",
        "install_hint": "pip install llama-index",
        "to_schema": llamaindex.to_llamaindex_schema,
        "to_tools": llamaindex.to_llamaindex_tools,
        "to_native_tools": llamaindex.to_llamaindex_native_tools,
    },
    "vercel": {
        "name": "vercel",
        "package_name": "ai",
        "install_hint": "npm install ai zod  # TypeScript adapter",
        "to_schema": vercel.to_vercel_schema,
        "to_tools": vercel.to_vercel_tools,
        "to_native_tools": vercel.to_vercel_native_tools,
    },
    "gemini": {
        "name": "gemini",
        "package_name": "google-generativeai",
        "install_hint": "pip install google-generativeai",
        "to_schema": gemini.to_gemini_schema,
        "to_tools": gemini.to_gemini_tools,
        "to_native_tools": gemini.to_gemini_native_tools,
    },
    "crewai": {
        "name": "crewai",
        "package_name": "crewai",
        "install_hint": "pip install crewai",
        "to_schema": crewai.to_crewai_schema,
        "to_tools": crewai.to_crewai_tools,
        "to_native_tools": crewai.to_crewai_native_tools,
    },
    "autogen": {
        "name": "autogen",
        "package_name": "pyautogen",
        "install_hint": "pip install pyautogen",
        "to_schema": autogen.to_autogen_schema,
        "to_tools": autogen.to_autogen_tools,
        "to_native_tools": autogen.to_autogen_native_tools,
    },
}

#: Provider keys this SDK knows about.
PROVIDER_NAMES = list(PROVIDERS)


def _get_adapter(provider):
    adapter = PROVIDERS.get(provider)
    if adapter is None:
        raise AgentToolsError(
            'Unknown provider "%s". Supported providers: %s. '
            "See docs/providers.md and docs/custom-provider.md to add your own."
            % (provider, ", ".join(PROVIDER_NAMES)),
            code="UNKNOWN_PROVIDER",
        )
    return adapter


def convert_tools(tools, provider):
    """Convert tools to a provider's function declarations (pure)."""
    return _get_adapter(provider)["to_schema"](tools)


def to_provider_tools(tools, provider, http_client=None):
    """Declarations + one execute dispatcher for a provider. Always works."""
    return _get_adapter(provider)["to_tools"](tools, http_client)


def to_provider_native_tools(tools, provider):
    """The provider SDK's own tool objects.

    Raises ProviderNotInstalledError (naming the package) when missing.
    """
    return _get_adapter(provider)["to_native_tools"](tools)


__all__ = [
    "PROVIDERS",
    "PROVIDER_NAMES",
    "convert_tools",
    "to_provider_tools",
    "to_provider_native_tools",
]
