"""Toolkit registry: built-ins, lookup, and custom registration."""

from __future__ import annotations

from ..errors import ToolkitNotFoundError
from .hackernews import hackernews_toolkit
from .jsonplaceholder import jsonplaceholder_toolkit

#: Toolkits shipped with the SDK.
builtin_toolkits = [hackernews_toolkit, jsonplaceholder_toolkit]

_registry = {toolkit.name: toolkit for toolkit in builtin_toolkits}


def register_toolkit(toolkit):
    """Register a custom toolkit so ``client.toolkit(name)`` can find it.

    See ``docs/custom-toolkit.md``.
    """
    _registry[toolkit.name] = toolkit


def get_toolkit(name):
    """Look up a toolkit by name. Raises ToolkitNotFoundError when unknown."""
    toolkit = _registry.get(name)
    if toolkit is None:
        raise ToolkitNotFoundError(name, list(_registry))
    return toolkit


def list_toolkit_names():
    """Names of all registered toolkits."""
    return list(_registry)


def all_tools():
    """Every tool from every registered toolkit."""
    tools = []
    for toolkit in _registry.values():
        tools.extend(toolkit.tools)
    return tools
