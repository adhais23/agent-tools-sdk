"""CrewAI adapter (``crewai``).

Native form: ``BaseTool`` subclasses built dynamically from the tool
definitions (needs ``crewai`` and ``pydantic``). Portable form: name,
description, and JSON Schema parameters, plus the shared execute
dispatcher.
"""

from __future__ import annotations

from ..errors import ProviderNotInstalledError
from .types import build_dispatcher, json_schema_to_pydantic_model


def to_crewai_schema(tools):
    return [
        {
            "name": tool.slug,
            "description": tool.description,
            "parameters": tool.parameters,
        }
        for tool in tools
    ]


def to_crewai_tools(tools, http_client=None):
    return {
        "declarations": to_crewai_schema(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "Use to_crewai_native_tools() for BaseTool objects "
        "(needs pip install crewai), or port these declarations into your "
        "own BaseTool subclass.",
    }


def to_crewai_native_tools(tools):
    try:
        from crewai.tools import BaseTool
    except ImportError:
        raise ProviderNotInstalledError(
            "crewai", "crewai", "pip install crewai"
        ) from None

    native = []
    for tool in tools:
        model_name = "".join(
            part.capitalize() for part in tool.slug.split("_")
        ) + "Args"
        model = json_schema_to_pydantic_model(model_name, tool.parameters)

        def make_run(t):
            def _run(self, **kwargs):
                return t.execute(kwargs)

            return _run

        cls = type(
            "".join(part.capitalize() for part in tool.slug.split("_")) + "Tool",
            (BaseTool,),
            {
                "__annotations__": {
                    "name": str,
                    "description": str,
                    "args_schema": type,
                },
                "name": tool.slug,
                "description": tool.description,
                "args_schema": model,
                "_run": make_run(tool),
            },
        )
        native.append(cls())
    return native
