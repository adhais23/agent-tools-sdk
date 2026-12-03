"""LlamaIndex adapter (``llama-index``).

Portable form: FunctionTool metadata (name, description, JSON Schema
parameters). Native form: ``FunctionTool`` instances (needs ``llama-index``
and ``pydantic``).
"""

from __future__ import annotations

from ..errors import ProviderNotInstalledError
from .types import build_dispatcher, json_schema_to_pydantic_model


def to_llamaindex_schema(tools):
    return [
        {
            "name": tool.slug,
            "description": tool.description,
            "parameters": tool.parameters,
        }
        for tool in tools
    ]


def to_llamaindex_tools(tools, http_client=None):
    return {
        "declarations": to_llamaindex_schema(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "Use declarations as FunctionTool metadata, or "
        "to_llamaindex_native_tools() for FunctionTool instances "
        "(needs pip install llama-index).",
    }


def to_llamaindex_native_tools(tools):
    try:
        from llama_index.core.tools import FunctionTool
    except ImportError:
        raise ProviderNotInstalledError(
            "llamaindex", "llama-index", "pip install llama-index"
        ) from None

    native = []
    for tool in tools:
        model_name = "".join(
            part.capitalize() for part in tool.slug.split("_")
        ) + "Args"
        model = json_schema_to_pydantic_model(model_name, tool.parameters)

        def make_fn(t):
            def fn(**kwargs):
                return t.execute(kwargs)

            return fn

        native.append(
            FunctionTool.from_defaults(
                fn=make_fn(tool),
                name=tool.slug,
                description=tool.description,
                fn_schema=model,
            )
        )
    return native
