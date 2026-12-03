"""Tools: definitions, argument validation, and execution."""

from __future__ import annotations

from typing import Any, Callable, Dict, Optional

from .errors import ToolExecutionError, ValidationError
from .http import ToolContext, default_http_client


class Tool:
    """A single callable tool.

    Created with :func:`define_tool` (or by a toolkit). :meth:`execute`
    validates arguments against the JSON Schema first, then runs the
    executor. Tool failures are wrapped in :class:`ToolExecutionError`;
    bad arguments raise :class:`ValidationError` naming the argument.
    """

    def __init__(self, slug, name, description, toolkit, parameters, execute):
        self.slug = slug
        self.name = name
        self.description = description
        self.toolkit = toolkit
        self.parameters = parameters
        self._execute = execute

    def execute(self, args=None, ctx=None):
        """Run the tool. ``ctx`` is filled in by Session/Client when omitted."""
        args = dict(args or {})
        validate_args(self.slug, args, self.parameters)
        context = ctx or ToolContext(http_client=default_http_client)
        if context.http_client is None:
            context.http_client = default_http_client
        try:
            return self._execute(args, context)
        except (ToolExecutionError, ValidationError):
            raise
        except Exception as exc:  # noqa: BLE001 - wrapped with context
            raise ToolExecutionError(self.slug, str(exc), cause=exc) from exc

    def to_dict(self):
        """The serialisable description (no executor)."""
        return {
            "slug": self.slug,
            "name": self.name,
            "description": self.description,
            "toolkit": self.toolkit,
            "parameters": self.parameters,
        }

    def __repr__(self):  # pragma: no cover - debugging aid
        return "Tool(slug=%r, toolkit=%r)" % (self.slug, self.toolkit)


def define_tool(slug, name, description, toolkit, parameters, execute):
    """Define a tool in one call. See ``docs/custom-toolkit.md``."""
    return Tool(slug, name, description, toolkit, parameters, execute)


def validate_args(tool_slug, args, schema):
    """Validate ``args`` against a tool parameter schema.

    Supports the subset of JSON Schema the SDK uses: required, type
    (string/number/integer/boolean/array/object), enum, nested objects.
    """
    if not isinstance(args, dict):
        raise ValidationError(tool_slug, "arguments must be an object")
    for required in schema.get("required", []):
        if required not in args or args[required] is None:
            raise ValidationError(tool_slug, 'argument "%s" is required' % required)
    for key, prop_schema in schema.get("properties", {}).items():
        if key in args and args[key] is not None:
            _check_value(tool_slug, '"%s"' % key, args[key], prop_schema)


def _check_value(tool_slug, label, value, schema):
    if "enum" in schema and value not in schema["enum"]:
        allowed = ", ".join(repr(v) for v in schema["enum"])
        raise ValidationError(
            tool_slug, "argument %s must be one of %s" % (label, allowed)
        )
    kind = schema.get("type")
    if kind == "string":
        if not isinstance(value, str):
            raise ValidationError(
                tool_slug,
                "argument %s must be a string, got %s"
                % (label, type(value).__name__),
            )
    elif kind == "number":
        if not isinstance(value, (int, float)) or isinstance(value, bool):
            raise ValidationError(tool_slug, "argument %s must be a number" % label)
    elif kind == "integer":
        if not isinstance(value, int) or isinstance(value, bool):
            raise ValidationError(tool_slug, "argument %s must be an integer" % label)
    elif kind == "boolean":
        if not isinstance(value, bool):
            raise ValidationError(tool_slug, "argument %s must be a boolean" % label)
    elif kind == "array":
        if not isinstance(value, list):
            raise ValidationError(tool_slug, "argument %s must be an array" % label)
        items = schema.get("items")
        if items:
            for i, item in enumerate(value):
                _check_value(tool_slug, "%s[%d]" % (label, i), item, items)
    elif kind == "object":
        if not isinstance(value, dict):
            raise ValidationError(tool_slug, "argument %s must be an object" % label)
        for required in schema.get("required", []):
            if required not in value:
                raise ValidationError(
                    tool_slug, "argument %s.%s is required" % (label, required)
                )
        for key, prop_schema in schema.get("properties", {}).items():
            if key in value and value[key] is not None:
                _check_value(tool_slug, "%s.%s" % (label, key), value[key], prop_schema)
