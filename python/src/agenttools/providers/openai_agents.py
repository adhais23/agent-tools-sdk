"""OpenAI Agents SDK (``openai-agents``) adapter.

Portable form: OpenAI chat-completions function definitions — usable with
the OpenAI API directly and with most OpenAI-compatible frameworks.
Native form: the Agents SDK's ``FunctionTool`` objects (needs
``openai-agents`` installed).
"""

from __future__ import annotations

import asyncio
import json

from ..errors import ProviderNotInstalledError
from .types import build_dispatcher


def to_openai_agents_schema(tools):
    return [
        {
            "type": "function",
            "name": tool.slug,
            "description": tool.description,
            "parameters": tool.parameters,
        }
        for tool in tools
    ]


def to_openai_agents_tools(tools, http_client=None):
    return {
        "declarations": to_openai_agents_schema(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "Pass declarations to the OpenAI API and route calls through "
        "execute(). For Agents SDK FunctionTool objects, use "
        "to_openai_agents_native_tools() (needs pip install openai-agents).",
    }


def to_openai_agents_native_tools(tools):
    try:
        from agents import FunctionTool
    except ImportError:
        raise ProviderNotInstalledError(
            "openai-agents", "openai-agents", "pip install openai-agents"
        ) from None

    native = []
    for tool in tools:

        def make_handler(t):
            async def handler(_ctx, args_json):
                args = json.loads(args_json) if isinstance(args_json, str) else dict(args_json)
                result = await asyncio.to_thread(t.execute, args)
                return json.dumps(result, default=str)

            return handler

        native.append(
            FunctionTool(
                name=tool.slug,
                description=tool.description,
                params_json_schema=tool.parameters,
                on_invoke_tool=make_handler(tool),
            )
        )
    return native
