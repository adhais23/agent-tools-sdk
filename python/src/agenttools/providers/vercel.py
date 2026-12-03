"""Vercel AI SDK adapter.

The Vercel AI SDK (``ai``) is TypeScript-only — there is no Python
package for it. In Python this adapter gives you the portable tool
definitions (name, description, JSON Schema parameters) plus the shared
execute dispatcher, and ``to_vercel_native_tools()`` says plainly to use
the TypeScript adapter (``npm install ai zod``) for native ``tool()``
objects.
"""

from __future__ import annotations

from ..errors import ProviderNotInstalledError
from .types import build_dispatcher


def to_vercel_schema(tools):
    return [
        {
            "name": tool.slug,
            "description": tool.description,
            "parameters": tool.parameters,
        }
        for tool in tools
    ]


def to_vercel_tools(tools, http_client=None):
    return {
        "declarations": to_vercel_schema(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "The Vercel AI SDK is TypeScript-only. Use the TypeScript "
        "adapter (npm install ai zod) for native tool() objects, or port "
        "these declarations into your own tool definitions.",
    }


def to_vercel_native_tools(tools):
    raise ProviderNotInstalledError(
        "vercel",
        "ai (TypeScript-only — no Python package exists)",
        "npm install ai zod  # then use the TypeScript adapter: agenttools/providers/vercel",
    )
