"""AutoGen adapter (``pyautogen``).

AutoGen registers tools as plain functions plus OpenAI-style function
definitions in ``llm_config``. This adapter gives you both: the
declarations for ``llm_config={"tools": ...}`` and the function map for
``register_for_execution()``.
"""

from __future__ import annotations

from ..errors import ProviderNotInstalledError
from .types import build_dispatcher


def to_autogen_schema(tools):
    return [
        {
            "type": "function",
            "function": {
                "name": tool.slug,
                "description": tool.description,
                "parameters": tool.parameters,
            },
        }
        for tool in tools
    ]


def _function_map(tools):
    functions = {}
    for tool in tools:

        def make_fn(t):
            def fn(**kwargs):
                return t.execute(kwargs)

            return fn

        functions[tool.slug] = make_fn(tool)
    return functions


def to_autogen_tools(tools, http_client=None):
    return {
        "declarations": to_autogen_schema(tools),
        "functions": _function_map(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "Use declarations in llm_config tools and register functions "
        "via agent.register_for_execution(functions). Needs pip install pyautogen "
        "for the agent itself.",
    }


def to_autogen_native_tools(tools):
    try:
        import autogen  # noqa: F401
    except ImportError:
        raise ProviderNotInstalledError(
            "autogen", "pyautogen", "pip install pyautogen"
        ) from None
    return {
        "functions": _function_map(tools),
        "schemas": to_autogen_schema(tools),
    }
