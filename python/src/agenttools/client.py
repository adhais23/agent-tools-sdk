"""The AgentTools client — one client, one way to get tools."""

from __future__ import annotations

import datetime
import os

from .auth import InMemoryCredentialStore, assert_credentials
from .errors import ToolNotFoundError
from .http import ToolContext, default_http_client
from .session import Session
from .toolkits import all_tools, get_toolkit, list_toolkit_names


class _SessionsNamespace:
    """``client.sessions.create(user_id)`` — mirrors the TypeScript client."""

    def __init__(self, client):
        self._client = client

    def create(self, user_id):
        return self._client.session(user_id)


class Client:
    """The AgentTools client.

    ::

        from agenttools import Client

        client = Client(api_key=os.environ.get("AGENT_TOOLS_API_KEY"))
        session = client.session("user_123")
        tools = session.tools(toolkit="hackernews")
    """

    def __init__(self, api_key=None, base_url=None, http_client=None,
                 credential_store=None):
        # API key: explicit arg wins, then the environment. Optional: the
        # built-in public toolkits work without one.
        self.api_key = api_key if api_key is not None else os.environ.get("AGENT_TOOLS_API_KEY")
        self.base_url = base_url
        self.http_client = http_client or default_http_client
        self.credential_store = credential_store or InMemoryCredentialStore()
        self.sessions = _SessionsNamespace(self)
        self._session_cache = {}

    @property
    def has_api_key(self):
        """True when an API key was provided (directly or via env)."""
        return bool(self.api_key)

    def set_credential_store(self, store):
        """Swap the credential store (e.g. for an encrypted DB)."""
        self.credential_store = store

    def session(self, user_id):
        """Get (or create) the session for a user.

        The same user ID returns the same session, so connected accounts
        persist across calls.
        """
        if not user_id or not isinstance(user_id, str):
            raise ValueError("session(user_id) requires a non-empty user ID string.")
        session = self._session_cache.get(user_id)
        if session is None:
            session = Session(self, user_id)
            self._session_cache[user_id] = session
        return session

    def toolkit(self, name):
        """Look up a toolkit by name. Raises ToolkitNotFoundError when unknown."""
        return get_toolkit(name)

    def list_toolkits(self):
        """Names of all installed toolkits."""
        return list_toolkit_names()

    def tools(self, toolkit=None, user_id=None):
        """All tools, optionally limited to one toolkit."""
        if toolkit is not None:
            return list(get_toolkit(toolkit).tools)
        return all_tools()

    def search_tools(self, query, limit=10):
        """Search tools by keyword across names, descriptions, toolkits.

        Best matches first (name matches rank above description matches).
        """
        def normalize(text):
            return text.lower().replace("-", " ").replace("_", " ")

        q = normalize(query.strip())
        if not q:
            return []
        scored = []
        for tool in all_tools():
            name = normalize("%s %s %s" % (tool.toolkit, tool.slug, tool.name))
            desc = normalize(tool.description)
            score = 2 if q in name else (1 if q in desc else 0)
            if score:
                scored.append((score, tool))
        scored.sort(key=lambda item: -item[0])
        return [tool for _, tool in scored[:limit]]

    def execute(self, tool_slug, args=None, user_id=None):
        """Execute a tool by slug, optionally as a specific user."""
        tool = next((t for t in all_tools() if t.slug == tool_slug), None)
        if tool is None:
            raise ToolNotFoundError(tool_slug, [t.slug for t in all_tools()])
        credentials = None
        if user_id is not None:
            credentials = self.credential_store.get(user_id, tool.toolkit)
        return tool.execute(
            args or {},
            ToolContext(
                user_id=user_id,
                credentials=credentials,
                http_client=self.http_client,
            ),
        )

    def connect_account(self, user_id, toolkit, credentials):
        """Connect a third-party account for a user (see Session)."""
        get_toolkit(toolkit)
        assert_credentials(toolkit, credentials)
        self.credential_store.set(user_id, toolkit, credentials)
        return {
            "toolkit": toolkit,
            "user_id": user_id,
            "credentials": dict(credentials),
            "connected_at": datetime.datetime.now(datetime.timezone.utc),
        }
