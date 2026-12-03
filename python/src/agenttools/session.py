"""Sessions: tools, accounts, and execution scoped to one user."""

from __future__ import annotations

import datetime

from .auth import assert_credentials
from .errors import ToolNotFoundError
from .http import ToolContext
from .toolkits import all_tools, get_toolkit, list_toolkit_names


class Session:
    """A session scopes tools, accounts, and executions to one user.

    Create one per user with ``client.session(user_id)`` — the same user ID
    always returns the same session, so connected accounts persist.
    """

    def __init__(self, client, user_id):
        self._client = client
        self.user_id = user_id
        self.id = "sess_%s" % user_id

    def tools(self, toolkit=None):
        """Tools available to this session, optionally limited to one toolkit."""
        if toolkit is not None:
            return list(get_toolkit(toolkit).tools)
        return all_tools()

    def search(self, query, limit=10):
        """Search tools by keyword across names, descriptions, toolkits."""
        return self._client.search_tools(query, limit=limit)

    def get_tool(self, slug):
        """Find one tool by slug. Raises ToolNotFoundError when unknown."""
        for tool in all_tools():
            if tool.slug == slug:
                return tool
        raise ToolNotFoundError(slug, [t.slug for t in all_tools()])

    def execute(self, tool_slug, args=None):
        """Execute a tool as this user, with this user's credentials."""
        tool = self.get_tool(tool_slug)
        credentials = self.get_credentials(tool.toolkit)
        return tool.execute(
            args or {},
            ToolContext(
                user_id=self.user_id,
                credentials=credentials,
                http_client=self._client.http_client,
            ),
        )

    def connect_account(self, toolkit, credentials):
        """Connect a third-party account for this user.

        Pass the tokens your app obtained from the provider's OAuth flow,
        e.g. ``session.connect_account("gmail", {"access_token": "..."})``.
        """
        get_toolkit(toolkit)  # raises ToolkitNotFoundError for unknown toolkits
        assert_credentials(toolkit, credentials)
        self._client.credential_store.set(self.user_id, toolkit, credentials)
        return {
            "toolkit": toolkit,
            "user_id": self.user_id,
            "credentials": dict(credentials),
            "connected_at": datetime.datetime.now(datetime.timezone.utc),
        }

    def disconnect_account(self, toolkit):
        """Remove a connected account."""
        self._client.credential_store.delete(self.user_id, toolkit)

    def connected_accounts(self):
        """Connected accounts for this user."""
        return self._client.credential_store.list(self.user_id)

    def get_credentials(self, toolkit):
        """Credentials for one toolkit, if this user connected it."""
        return self._client.credential_store.get(self.user_id, toolkit)

    def list_toolkits(self):
        """All toolkit names available to this session."""
        return list_toolkit_names()
