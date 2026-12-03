"""Hacker News toolkit — live public data, no API key needed."""

from __future__ import annotations

import re

from ..errors import ToolExecutionError
from ..http import HttpConnectionError, HttpStatusError
from ..tool import define_tool

HN_API = "https://hn.algolia.com/api/v1"


def _get(ctx, path, tool_slug):
    """GET JSON from the Algolia HN API, with a clean error on failure."""
    try:
        return ctx.http_client(HN_API + path)
    except HttpStatusError as exc:
        raise ToolExecutionError(
            tool_slug,
            "Hacker News API returned HTTP %s for %s." % (exc.status, path),
        ) from exc
    except HttpConnectionError as exc:
        raise ToolExecutionError(
            tool_slug,
            "could not reach the Hacker News API (%s). "
            "Check your network connection." % exc,
        ) from exc


def _simplify_hit(hit):
    return {
        "id": hit.get("objectID"),
        "title": hit.get("title"),
        "url": hit.get("url"),
        "author": hit.get("author"),
        "points": hit.get("points", 0),
        "num_comments": hit.get("num_comments", 0),
        "created_at": hit.get("created_at"),
    }


def _search(args, ctx):
    query = str(args["query"])
    tags = str(args.get("tags") or "story")
    hits_per_page = min(max(int(args.get("hitsPerPage", 5)), 1), 50)
    page = max(int(args.get("page", 0)), 0)
    from urllib.parse import quote

    path = (
        "/search?query=%s&tags=%s&hitsPerPage=%d&page=%d"
        % (quote(query), quote(tags), hits_per_page, page)
    )
    data = _get(ctx, path, "hackernews_search")
    return {
        "query": query,
        "totalHits": data.get("nbHits", 0),
        "results": [_simplify_hit(h) for h in data.get("hits", [])],
    }


def _top_stories(args, ctx):
    hits_per_page = min(max(int(args.get("hitsPerPage", 10)), 1), 50)
    data = _get(
        ctx,
        "/search?tags=front_page&hitsPerPage=%d" % hits_per_page,
        "hackernews_top_stories",
    )
    return {"results": [_simplify_hit(h) for h in data.get("hits", [])]}


def _get_item(args, ctx):
    from urllib.parse import quote

    item_id = str(args["id"])
    data = _get(ctx, "/items/%s" % quote(item_id), "hackernews_get_item")
    comments = []
    for child in (data.get("children") or [])[:5]:
        text = re.sub(r"<[^>]+>", "", child.get("text") or "")[:500]
        comments.append(
            {
                "id": child.get("id"),
                "author": child.get("author"),
                "text": text,
                "replies": len(child.get("children") or []),
            }
        )
    return {
        "id": data.get("id", item_id),
        "title": data.get("title"),
        "text": data.get("text"),
        "url": data.get("url"),
        "author": data.get("author"),
        "points": data.get("points", 0),
        "topComments": comments,
    }


hackernews_search = define_tool(
    slug="hackernews_search",
    name="Search Hacker News",
    description="Search Hacker News for stories matching a query. Returns matching "
    "stories with title, URL, author, points and comment count.",
    toolkit="hackernews",
    parameters={
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "Search terms, e.g. 'AI agents'"},
            "tags": {
                "type": "string",
                "description": "Algolia tags filter: 'story', 'comment', 'ask_hn', 'show_hn'. Default 'story'.",
                "default": "story",
            },
            "hitsPerPage": {
                "type": "integer",
                "description": "How many results to return (1-50). Default 5.",
                "default": 5,
            },
            "page": {"type": "integer", "description": "Result page, 0-based. Default 0.", "default": 0},
        },
        "required": ["query"],
        "additionalProperties": False,
    },
    execute=_search,
)

hackernews_top_stories = define_tool(
    slug="hackernews_top_stories",
    name="Hacker News top stories",
    description="Get the current Hacker News front-page stories, ranked as readers see them right now.",
    toolkit="hackernews",
    parameters={
        "type": "object",
        "properties": {
            "hitsPerPage": {
                "type": "integer",
                "description": "How many stories to return (1-50). Default 10.",
                "default": 10,
            },
        },
        "required": [],
        "additionalProperties": False,
    },
    execute=_top_stories,
)

hackernews_get_item = define_tool(
    slug="hackernews_get_item",
    name="Get Hacker News item",
    description="Get a single Hacker News item by ID — a story with its top comments, or a single comment with its replies.",
    toolkit="hackernews",
    parameters={
        "type": "object",
        "properties": {
            "id": {"type": "string", "description": "The item ID (objectID from search results)."},
        },
        "required": ["id"],
        "additionalProperties": False,
    },
    execute=_get_item,
)


class HackerNewsToolkit:
    name = "hackernews"
    description = (
        "Hacker News via the public Algolia API — search stories, read the "
        "front page, and fetch items with comments. No key required."
    )
    version = "1.0.0"
    tools = [hackernews_search, hackernews_top_stories, hackernews_get_item]


hackernews_toolkit = HackerNewsToolkit()
