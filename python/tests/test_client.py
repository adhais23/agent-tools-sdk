import os
import unittest
from unittest import mock

from agenttools import Client, InMemoryCredentialStore
from agenttools.errors import AuthenticationError, ToolkitNotFoundError


class TestClientConstruction(unittest.TestCase):
    def test_works_without_api_key(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            client = Client()
        self.assertFalse(client.has_api_key)
        self.assertIsNone(client.api_key)

    def test_accepts_api_key_from_arg(self):
        client = Client(api_key="test-key")
        self.assertTrue(client.has_api_key)
        self.assertEqual(client.api_key, "test-key")

    def test_reads_api_key_from_env(self):
        with mock.patch.dict(os.environ, {"AGENT_TOOLS_API_KEY": "env-key"}):
            client = Client()
        self.assertEqual(client.api_key, "env-key")

    def test_explicit_key_wins_over_env(self):
        with mock.patch.dict(os.environ, {"AGENT_TOOLS_API_KEY": "env-key"}):
            client = Client(api_key="explicit")
        self.assertEqual(client.api_key, "explicit")


class TestSessions(unittest.TestCase):
    def test_session_bound_to_user(self):
        client = Client()
        session = client.session("user_123")
        self.assertEqual(session.user_id, "user_123")
        self.assertEqual(session.id, "sess_user_123")

    def test_same_user_returns_same_session(self):
        client = Client()
        self.assertIs(client.session("u1"), client.session("u1"))
        self.assertIsNot(client.session("u1"), client.session("u2"))

    def test_sessions_create_mirrors_session(self):
        client = Client()
        self.assertIs(client.sessions.create("u9"), client.session("u9"))

    def test_rejects_empty_user_id(self):
        client = Client()
        with self.assertRaisesRegex(ValueError, "non-empty user ID"):
            client.session("")


class TestToolkitLookup(unittest.TestCase):
    def test_lists_builtin_toolkits(self):
        client = Client()
        names = client.list_toolkits()
        self.assertIn("hackernews", names)
        self.assertIn("jsonplaceholder", names)

    def test_toolkit_returns_tools(self):
        client = Client()
        toolkit = client.toolkit("hackernews")
        self.assertEqual(toolkit.name, "hackernews")
        self.assertEqual(len(toolkit.tools), 3)

    def test_unknown_toolkit_error_is_helpful(self):
        client = Client()
        with self.assertRaises(ToolkitNotFoundError) as ctx:
            client.toolkit("gmail")
        self.assertEqual(ctx.exception.code, "TOOLKIT_NOT_FOUND")
        self.assertIn("hackernews", str(ctx.exception))
        self.assertIn("jsonplaceholder", str(ctx.exception))


class TestToolSearch(unittest.TestCase):
    def test_finds_tools_by_name(self):
        client = Client()
        tools = client.search_tools("hackernews")
        self.assertGreaterEqual(len(tools), 3)
        self.assertTrue(all(t.toolkit == "hackernews" for t in tools))

    def test_finds_tools_by_description_keyword(self):
        client = Client()
        tools = client.search_tools("front page")
        self.assertEqual(tools[0].slug, "hackernews_top_stories")

    def test_no_match_and_empty_query(self):
        client = Client()
        self.assertEqual(client.search_tools("zzz-no-such-tool"), [])
        self.assertEqual(client.search_tools("   "), [])

    def test_respects_limit(self):
        client = Client()
        tools = client.search_tools("hackernews", limit=1)
        self.assertEqual(len(tools), 1)


class TestConnectedAccounts(unittest.TestCase):
    def test_connect_account_stores_per_user(self):
        client = Client()
        account = client.connect_account("user_1", "hackernews", {"api_key": "k"})
        self.assertEqual(account["toolkit"], "hackernews")
        session = client.session("user_1")
        accounts = session.connected_accounts()
        self.assertEqual(len(accounts), 1)
        self.assertEqual(accounts[0]["credentials"]["api_key"], "k")
        self.assertEqual(client.session("user_2").connected_accounts(), [])

    def test_connect_account_rejects_empty_credentials(self):
        client = Client()
        with self.assertRaises(AuthenticationError) as ctx:
            client.connect_account("user_1", "hackernews", {})
        self.assertIn("non-empty object", str(ctx.exception))

    def test_connect_account_rejects_unknown_toolkit(self):
        client = Client()
        with self.assertRaises(ToolkitNotFoundError):
            client.connect_account("user_1", "nope", {"api_key": "k"})

    def test_disconnect_account_removes_it(self):
        client = Client()
        session = client.session("user_1")
        session.connect_account("hackernews", {"api_key": "k"})
        session.disconnect_account("hackernews")
        self.assertEqual(session.connected_accounts(), [])

    def test_set_credential_store_swaps_store(self):
        client = Client()
        store = InMemoryCredentialStore()
        client.set_credential_store(store)
        client.session("u").connect_account("hackernews", {"api_key": "k"})
        self.assertEqual(store.get("u", "hackernews")["api_key"], "k")


if __name__ == "__main__":
    unittest.main()
