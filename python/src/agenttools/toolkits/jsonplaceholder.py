"""JSONPlaceholder toolkit — a public fake REST API for demos and tests.

https://jsonplaceholder.typicode.com — no key required. Writes are faked
by the API itself (it returns the object as if it were created).
"""

from __future__ import annotations

from ..errors import ToolExecutionError
from ..http import HttpConnectionError, HttpStatusError
from ..tool import define_tool

API = "https://jsonplaceholder.typicode.com"


def _request(ctx, path, tool_slug, method="GET", body=None):
    try:
        return ctx.http_client(API + path, method=method, body=body)
    except HttpStatusError as exc:
        raise ToolExecutionError(
            tool_slug,
            "JSONPlaceholder returned HTTP %s for %s." % (exc.status, path),
        ) from exc
    except HttpConnectionError as exc:
        raise ToolExecutionError(
            tool_slug,
            "could not reach JSONPlaceholder (%s). Check your network "
            "connection." % exc,
        ) from exc


def _list_posts(args, ctx):
    limit = min(max(int(args.get("limit", 10)), 1), 100)
    query = "?userId=%d" % int(args["userId"]) if args.get("userId") is not None else ""
    posts = _request(ctx, "/posts" + query, "jsonplaceholder_list_posts")
    return list(posts)[:limit]


def _get_post(args, ctx):
    return _request(ctx, "/posts/%d" % int(args["id"]), "jsonplaceholder_get_post")


def _list_users(args, ctx):
    return _request(ctx, "/users", "jsonplaceholder_list_users")


def _create_post(args, ctx):
    return _request(
        ctx,
        "/posts",
        "jsonplaceholder_create_post",
        method="POST",
        body={"title": args["title"], "body": args["body"], "userId": args["userId"]},
    )


jsonplaceholder_list_posts = define_tool(
    slug="jsonplaceholder_list_posts",
    name="List posts",
    description="List fake blog posts, optionally filtered by user ID.",
    toolkit="jsonplaceholder",
    parameters={
        "type": "object",
        "properties": {
            "userId": {"type": "integer", "description": "Only posts by this user ID."},
            "limit": {"type": "integer", "description": "How many posts to return (1-100). Default 10.", "default": 10},
        },
        "required": [],
        "additionalProperties": False,
    },
    execute=_list_posts,
)

jsonplaceholder_get_post = define_tool(
    slug="jsonplaceholder_get_post",
    name="Get post",
    description="Get a single fake blog post by ID.",
    toolkit="jsonplaceholder",
    parameters={
        "type": "object",
        "properties": {"id": {"type": "integer", "description": "The post ID (1-100)."}},
        "required": ["id"],
        "additionalProperties": False,
    },
    execute=_get_post,
)

jsonplaceholder_list_users = define_tool(
    slug="jsonplaceholder_list_users",
    name="List users",
    description="List the fake users of the placeholder API.",
    toolkit="jsonplaceholder",
    parameters={"type": "object", "properties": {}, "required": [], "additionalProperties": False},
    execute=_list_users,
)

jsonplaceholder_create_post = define_tool(
    slug="jsonplaceholder_create_post",
    name="Create post",
    description="Create a fake blog post. JSONPlaceholder fakes the write and returns "
    "the post with id 101 — useful for demonstrating a write tool without side effects.",
    toolkit="jsonplaceholder",
    parameters={
        "type": "object",
        "properties": {
            "title": {"type": "string", "description": "Post title."},
            "body": {"type": "string", "description": "Post body."},
            "userId": {"type": "integer", "description": "Author user ID."},
        },
        "required": ["title", "body", "userId"],
        "additionalProperties": False,
    },
    execute=_create_post,
)


class JsonPlaceholderToolkit:
    name = "jsonplaceholder"
    description = (
        "JSONPlaceholder — a public fake REST API for demos. Lists/gets/creates "
        "posts and users. No key required; writes are faked by the API."
    )
    version = "1.0.0"
    tools = [
        jsonplaceholder_list_posts,
        jsonplaceholder_get_post,
        jsonplaceholder_list_users,
        jsonplaceholder_create_post,
    ]


jsonplaceholder_toolkit = JsonPlaceholderToolkit()
