"""Google Gemini adapter (``google-generativeai``).

Gemini's FunctionDeclaration parameters use OpenAPI-style types (STRING,
NUMBER, INTEGER, BOOLEAN, ARRAY, OBJECT), so this adapter maps our
lowercase JSON Schema types to Gemini's uppercase ones. The model accepts
the declarations directly — no wrapper class is needed, so the native
form is the schema form.
"""

from __future__ import annotations

from .types import build_dispatcher

_TYPE_MAP = {
    "string": "STRING",
    "number": "NUMBER",
    "integer": "INTEGER",
    "boolean": "BOOLEAN",
    "array": "ARRAY",
    "object": "OBJECT",
}


def _map_property(prop):
    out = {"type": _TYPE_MAP.get(prop.get("type"), "STRING")}
    if prop.get("description"):
        out["description"] = prop["description"]
    if "enum" in prop:
        out["enum"] = prop["enum"]
    if prop.get("items"):
        out["items"] = _map_property(prop["items"])
    if prop.get("properties"):
        out["properties"] = {
            key: _map_property(value) for key, value in prop["properties"].items()
        }
    if prop.get("required"):
        out["required"] = prop["required"]
    return out


def to_gemini_schema(tools):
    declarations = []
    for tool in tools:
        declarations.append(
            {
                "name": tool.slug,
                "description": tool.description,
                "parameters": {
                    "type": "OBJECT",
                    "properties": {
                        key: _map_property(value)
                        for key, value in tool.parameters.get("properties", {}).items()
                    },
                    "required": tool.parameters.get("required", []),
                },
            }
        )
    return declarations


def to_gemini_tools(tools, http_client=None):
    return {
        "declarations": to_gemini_schema(tools),
        "execute": build_dispatcher(tools, http_client),
        "notice": "Pass declarations as functionDeclarations: "
        "model = genai.GenerativeModel(model_name, tools=[{'function_declarations': declarations}]). "
        "No extra package needed for declarations.",
    }


def to_gemini_native_tools(tools):
    return to_gemini_schema(tools)
