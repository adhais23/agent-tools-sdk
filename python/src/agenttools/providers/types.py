"""Shared plumbing for provider adapters."""

from __future__ import annotations

from ..errors import ProviderNotInstalledError, ToolNotFoundError


def build_dispatcher(tools, http_client=None):
    """Build the shared ``execute(name, args)`` dispatcher for a tool list."""

    def execute(name, args=None):
        for tool in tools:
            if tool.slug == name:
                from ..http import ToolContext

                return tool.execute(
                    args or {},
                    ToolContext(http_client=http_client)
                    if http_client is not None
                    else None,
                )
        raise ToolNotFoundError(name, [t.slug for t in tools])

    return execute


def json_schema_to_pydantic_model(name, schema):
    """Build a pydantic model from a tool parameter schema.

    Used by the native wrappers of providers whose tool classes take a
    pydantic ``args_schema`` (LangChain, LlamaIndex, CrewAI).
    """
    try:
        from pydantic import Field, create_model
    except ImportError:
        raise ProviderNotInstalledError(
            "pydantic", "pydantic", "pip install pydantic"
        ) from None
    type_map = {
        "string": str,
        "number": float,
        "integer": int,
        "boolean": bool,
        "array": list,
        "object": dict,
    }
    fields = {}
    for key, prop in schema.get("properties", {}).items():
        py_type = type_map.get(prop.get("type"), str)
        required = key in (schema.get("required") or [])
        default = ... if required else prop.get("default")
        fields[key] = (
            py_type,
            Field(default=default, description=prop.get("description", "")),
        )
    return create_model(name, **fields)
