"""LangGraph adapter.

LangGraph consumes LangChain tools directly — a graph node's tools are the
same ``StructuredTool`` instances (or the same ``bind_tools`` definitions).
This adapter is therefore the LangChain adapter under a LangGraph name, so
``convert_tools(tools, "langgraph")`` works exactly as developers expect.
"""

from __future__ import annotations

from .langchain import (
    to_langchain_native_tools,
    to_langchain_schema,
    to_langchain_tools,
)


def to_langgraph_schema(tools):
    return to_langchain_schema(tools)


def to_langgraph_tools(tools, http_client=None):
    result = to_langchain_tools(tools, http_client)
    result["notice"] = (
        "LangGraph uses LangChain tools. Pass declarations to bind_tools(), "
        "or use to_langgraph_native_tools() for tool instances "
        "(needs pip install langgraph langchain-core)."
    )
    return result


def to_langgraph_native_tools(tools):
    return to_langchain_native_tools(tools)
