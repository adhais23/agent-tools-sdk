"""LangChain adapter (``langchain-core``).

Portable form: OpenAI-style function definitions, which LangChain accepts
via ``convert_to_openai_tool`` / ``bind_tools``. Native form:
``StructuredTool`` instances (needs ``langchain-core`` and ``pydantic``).
"""

from __future__ import annotations

import json

from ..errors import ProviderNotInstalledError
from .types import build_dispatcher, json_schema_to_pydantic_model


def to_langchain_schema(tools):
    return [
        {
            "name": tool.slug,
            "description": tool.description,
            "parameters": tool.parameters,
        }
        for tool in tools
    ]


def to_langchain_tools(tools, http_client=None):
    return {
        "declarations": to_langchain_schema(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "Use declarations with model.bind_tools(), or "
        "to_langchain_native_tools() for StructuredTool instances "
        "(needs pip install langchain-core).",
    }


def to_langchain_native_tools(tools):
    try:
        from langchain_core.tools import StructuredTool
    except ImportError:
        raise ProviderNotInstalledError(
            "langchain", "langchain-core", "pip install langchain-core"
        ) from None

    native = []
    for tool in tools:
        model_name = "".join(
            part.capitalize() for part in tool.slug.split("_")
        ) + "Args"
        model = json_schema_to_pydantic_model(model_name, tool.parameters)

        def make_func(t):
            def func(**kwargs):
                return json.dumps(t.execute(kwargs), default=str)

            return func

        native.append(
            StructuredTool.from_function(
                func=make_func(tool),
                name=tool.slug,
                description=tool.description,
                args_schema=model,
            )
        )
    return native
