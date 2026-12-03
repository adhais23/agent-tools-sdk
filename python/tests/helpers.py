"""Shared test helpers: stub HTTP clients (no network in tests)."""

from agenttools.http import HttpConnectionError, HttpStatusError

HN_SEARCH_RESPONSE = {
    "hits": [
        {
            "objectID": "123",
            "title": "AI agents are taking over",
            "url": "https://example.com/agents",
            "author": "pg",
            "points": 123,
            "num_comments": 45,
            "created_at": "2026-12-04T00:00:00.000Z",
        },
        {
            "objectID": "124",
            "title": "Show HN: My agent framework",
            "url": "https://example.com/show",
            "author": "alice",
            "points": 42,
            "num_comments": 7,
            "created_at": "2026-12-04T01:00:00.000Z",
        },
    ],
    "nbHits": 2,
}

HN_ITEM_RESPONSE = {
    "id": 123,
    "title": "AI agents are taking over",
    "text": None,
    "url": "https://example.com/agents",
    "author": "pg",
    "points": 123,
    "children": [
        {"id": 1, "author": "bob", "text": "<p>Great post!</p>", "children": [{"id": 2}]},
        {"id": 3, "author": "carol", "text": "I disagree.", "children": []},
    ],
}

JSONPLACEHOLDER_POSTS = [
    {"userId": 1, "id": 1, "title": "post one", "body": "body one"},
    {"userId": 1, "id": 2, "title": "post two", "body": "body two"},
    {"userId": 2, "id": 3, "title": "post three", "body": "body three"},
]


def stub_http_client(handler):
    """Build a fake HTTP client: handler(url, method, body) -> parsed JSON."""

    def client(url, method="GET", body=None, headers=None):
        return handler(url, method, body)

    return client


def stub_http_status(status):
    """Build an HTTP client that always answers with an error status."""

    def client(url, method="GET", body=None, headers=None):
        raise HttpStatusError(status, url)

    return client


def stub_http_throws(message="network down"):
    """Build an HTTP client that always fails to connect."""

    def client(url, method="GET", body=None, headers=None):
        raise HttpConnectionError(message)

    return client
