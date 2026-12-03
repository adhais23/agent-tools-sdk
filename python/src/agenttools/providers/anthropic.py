"""Anthropic (Claude) adapter.

Anthropic has no tool class — tools ARE the ``input_schema`` declarations,
passed to ``client.messages.create(tools=...)``. So the native form is the
schema form; no extra package is ever needed.
"""

from __future__ import annotations

from .types import build_dispatcher


def to_anthropic_schema(tools):
    return [
        {
            "name": tool.slug,
            "description": tool.description,
            "input_schema": tool.parameters,
        }
        for tool in tools
    ]


def to_anthropic_tools(tools, http_client=None):
    return {
        "declarations": to_anthropic_schema(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "Pass declarations as `tools` to client.messages.create() and "
        "route tool_use blocks through execute(). No extra package needed.",
    }


def to_anthropic_native_tools(tools):
    return to_anthropic_schema(tools)
