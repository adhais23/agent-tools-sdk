import unittest

from agenttools import Client, define_tool
from agenttools.errors import (
    ToolExecutionError,
    ToolNotFoundError,
    ValidationError,
)
from helpers import (
    HN_ITEM_RESPONSE,
    HN_SEARCH_RESPONSE,
    JSONPLACEHOLDER_POSTS,
    stub_http_client,
    stub_http_status,
    stub_http_throws,
)


class TestHackerNewsTools(unittest.TestCase):
    def test_search_simplifies_hits(self):
        seen_urls = []

        def handler(url, method, body):
            seen_urls.append(url)
            return HN_SEARCH_RESPONSE

        client = Client(http_client=stub_http_client(handler))
        result = client.execute("hackernews_search", {"query": "AI agents"})
        self.assertIn("hn.algolia.com/api/v1/search", seen_urls[0])
        self.assertIn("query=AI%20agents", seen_urls[0])
        self.assertEqual(result["totalHits"], 2)
        self.assertEqual(result["results"][0]["title"], "AI agents are taking over")
        self.assertEqual(result["results"][0]["points"], 123)
        self.assertEqual(result["results"][0]["id"], "123")

    def test_top_stories_hits_front_page_tag(self):
        seen_urls = []

        def handler(url, method, body):
            seen_urls.append(url)
            return {"hits": HN_SEARCH_RESPONSE["hits"][:1]}

        client = Client(http_client=stub_http_client(handler))
        result = client.execute("hackernews_top_stories", {"hitsPerPage": 1})
        self.assertIn("tags=front_page", seen_urls[0])
        self.assertEqual(len(result["results"]), 1)

    def test_get_item_strips_html_from_comments(self):
        def handler(url, method, body):
            self.assertTrue(url.endswith("/items/123"))
            return HN_ITEM_RESPONSE

        client = Client(http_client=stub_http_client(handler))
        result = client.execute("hackernews_get_item", {"id": "123"})
        self.assertEqual(result["title"], "AI agents are taking over")
        self.assertEqual(result["topComments"][0]["text"], "Great post!")


class TestJsonPlaceholderTools(unittest.TestCase):
    def test_list_posts_slices_to_limit(self):
        client = Client(http_client=stub_http_client(lambda u, m, b: JSONPLACEHOLDER_POSTS))
        result = client.execute("jsonplaceholder_list_posts", {"limit": 2})
        self.assertEqual(len(result), 2)

    def test_create_post_sends_post_with_body(self):
        seen = {}

        def handler(url, method, body):
            seen["method"] = method
            seen["body"] = body
            return {"id": 101, "title": "hi", "body": "there", "userId": 1}

        client = Client(http_client=stub_http_client(handler))
        result = client.execute(
            "jsonplaceholder_create_post",
            {"title": "hi", "body": "there", "userId": 1},
        )
        self.assertEqual(seen["method"], "POST")
        self.assertEqual(result["id"], 101)


class TestValidation(unittest.TestCase):
    def test_missing_required_argument(self):
        client = Client(http_client=stub_http_client(lambda u, m, b: {}))
        with self.assertRaises(ValidationError) as ctx:
            client.execute("hackernews_search", {})
        self.assertEqual(ctx.exception.code, "VALIDATION_ERROR")
        self.assertIn('"query" is required', str(ctx.exception))

    def test_wrong_argument_type(self):
        client = Client(http_client=stub_http_client(lambda u, m, b: {}))
        with self.assertRaises(ValidationError) as ctx:
            client.execute("hackernews_search", {"query": 42})
        self.assertIn("must be a string", str(ctx.exception))

    def test_non_integer_where_integer_required(self):
        client = Client(http_client=stub_http_client(lambda u, m, b: {}))
        with self.assertRaises(ValidationError) as ctx:
            client.execute("hackernews_search", {"query": "x", "hitsPerPage": 2.5})
        self.assertIn("must be an integer", str(ctx.exception))

    def test_define_tool_validates_enum(self):
        tool = define_tool(
            slug="echo",
            name="Echo",
            description="Echoes back a choice.",
            toolkit="test",
            parameters={
                "type": "object",
                "properties": {"choice": {"type": "string", "enum": ["a", "b"]}},
                "required": ["choice"],
            },
            execute=lambda args, ctx: args["choice"],
        )
        self.assertEqual(tool.execute({"choice": "a"}), "a")
        with self.assertRaises(ValidationError) as ctx:
            tool.execute({"choice": "c"})
        self.assertIn("must be one of", str(ctx.exception))


class TestErrorPaths(unittest.TestCase):
    def test_unknown_tool(self):
        client = Client(http_client=stub_http_client(lambda u, m, b: {}))
        with self.assertRaises(ToolNotFoundError) as ctx:
            client.execute("no_such_tool", {})
        self.assertEqual(ctx.exception.code, "TOOL_NOT_FOUND")
        self.assertIn("hackernews_search", str(ctx.exception))

    def test_http_500_raises_tool_execution_error(self):
        client = Client(http_client=stub_http_status(500))
        with self.assertRaises(ToolExecutionError) as ctx:
            client.execute("hackernews_search", {"query": "x"})
        self.assertEqual(ctx.exception.code, "TOOL_EXECUTION_ERROR")
        self.assertIn("HTTP 500", str(ctx.exception))

    def test_network_failure_raises_helpful_error(self):
        client = Client(http_client=stub_http_throws())
        with self.assertRaises(ToolExecutionError) as ctx:
            client.execute("hackernews_search", {"query": "x"})
        self.assertIn("could not reach", str(ctx.exception))

    def test_session_execute_passes_user_credentials(self):
        seen = {}

        def whoami(args, ctx):
            seen["credentials"] = ctx.credentials
            return {"user_id": ctx.user_id}

        tool = define_tool(
            slug="whoami",
            name="Who am I",
            description="Returns the credentials it was given.",
            toolkit="hackernews",
            parameters={"type": "object", "properties": {}, "required": []},
            execute=whoami,
        )
        client = Client()
        toolkit = client.toolkit("hackernews")
        toolkit.tools.append(tool)
        try:
            session = client.session("user_7")
            session.connect_account("hackernews", {"access_token": "tok-1"})
            result = session.execute("whoami")
            self.assertEqual(result["user_id"], "user_7")
            self.assertEqual(seen["credentials"]["access_token"], "tok-1")
        finally:
            toolkit.tools.pop()


if __name__ == "__main__":
    unittest.main()
