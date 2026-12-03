"""Authentication handling.

AgentTools is honest about what it is: a client-side framework, not a
hosted 1000-app backend. For public toolkits (Hacker News,
JSONPlaceholder) no credentials are needed at all. For apps that need
OAuth (Gmail, GitHub, Slack, ...), the *developer* connects their users'
accounts and hands the resulting tokens to the SDK — the SDK stores them,
scopes them per user, and passes them to tool executors. It never phones
home with them.

The default store keeps credentials in memory only. For production, plug
in your own store (encrypted DB, vault, ...) with
``client.set_credential_store()``.
"""

from __future__ import annotations

from typing import Dict, List, Optional, Protocol

from .errors import AuthenticationError


class CredentialStore(Protocol):
    """Minimal store interface a production credential store must implement."""

    def get(self, user_id, toolkit):
        ...

    def set(self, user_id, toolkit, credentials):
        ...

    def delete(self, user_id, toolkit):
        ...

    def list(self, user_id):
        ...


class InMemoryCredentialStore:
    """In-memory store. Fine for demos and tests; do not use in production."""

    def __init__(self):
        self._accounts = {}

    @staticmethod
    def _key(user_id, toolkit):
        return "%s::%s" % (user_id, toolkit)

    def get(self, user_id, toolkit):
        account = self._accounts.get(self._key(user_id, toolkit))
        return dict(account["credentials"]) if account else None

    def set(self, user_id, toolkit, credentials):
        import datetime

        self._accounts[self._key(user_id, toolkit)] = {
            "toolkit": toolkit,
            "user_id": user_id,
            "credentials": dict(credentials),
            "connected_at": datetime.datetime.now(datetime.timezone.utc),
        }

    def delete(self, user_id, toolkit):
        self._accounts.pop(self._key(user_id, toolkit), None)

    def list(self, user_id):
        return [
            dict(account)
            for account in self._accounts.values()
            if account["user_id"] == user_id
        ]


def assert_credentials(toolkit, credentials):
    """Validate the shape of credentials a developer hands us."""
    if (
        not isinstance(credentials, dict)
        or not credentials
    ):
        raise AuthenticationError(
            'Cannot connect "%s": credentials must be a non-empty object, '
            'e.g. {"access_token": "..."} or {"api_key": "..."}. AgentTools '
            "does not run OAuth for you — complete the provider's OAuth flow "
            "in your app, then pass the resulting tokens here." % toolkit
        )
