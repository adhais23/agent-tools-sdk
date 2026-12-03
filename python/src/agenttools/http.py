"""Shared types and the HTTP client for the AgentTools SDK."""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Optional


class HttpStatusError(Exception):
    """An HTTP request returned a non-2xx status."""

    def __init__(self, status, url):
        super().__init__("HTTP %s for %s" % (status, url))
        self.status = status
        self.url = url


class HttpConnectionError(Exception):
    """An HTTP request could not be made at all (DNS, network, proxy...)."""


# A callable that performs one HTTP request and returns parsed JSON.
# Signature: (url, method="GET", body=None, headers=None) -> parsed JSON.
HttpClient = Callable[..., Any]


def default_http_client(url, method="GET", body=None, headers=None):
    """Default HTTP client built on :mod:`urllib` (stdlib only).

    Respects the ``https_proxy``/``http_proxy`` environment variables, so it
    works behind a corporate or sandbox egress proxy without configuration.
    """
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Accept", "application/json")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    for key, value in (headers or {}).items():
        req.add_header(key, value)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise HttpStatusError(exc.code, url) from exc
    except urllib.error.URLError as exc:
        raise HttpConnectionError(
            "could not reach %s (%s)" % (url, exc.reason)
        ) from exc


@dataclass
class ToolContext:
    """Context handed to a tool's executor."""

    user_id: Optional[str] = None
    credentials: Optional[Dict[str, Any]] = None
    http_client: HttpClient = field(default=default_http_client)
