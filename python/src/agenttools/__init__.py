"""AgentTools — give your AI agents real tools without wiring every integration by hand.

::

    from agenttools import Client

    client = Client(api_key=os.environ.get("AGENT_TOOLS_API_KEY"))
    session = client.session("user_123")
    tools = session.tools(toolkit="hackernews")

Then hand the tools to your agent framework with a provider adapter::

    from agenttools.providers import convert_tools

    declarations = convert_tools(tools, "anthropic")
"""

from .auth import InMemoryCredentialStore, assert_credentials
from .client import Client
from .errors import (
    AgentToolsError,
    AuthenticationError,
    ConfigurationError,
    ProviderNotInstalledError,
    ToolExecutionError,
    ToolNotFoundError,
    ToolkitNotFoundError,
    ValidationError,
)
from .http import ToolContext
from .session import Session
from .tool import Tool, define_tool, validate_args
from .toolkits import (
    all_tools,
    builtin_toolkits,
    get_toolkit,
    list_toolkit_names,
    register_toolkit,
)
from .toolkits.hackernews import (
    hackernews_get_item,
    hackernews_search,
    hackernews_toolkit,
    hackernews_top_stories,
)
from .toolkits.jsonplaceholder import (
    jsonplaceholder_create_post,
    jsonplaceholder_get_post,
    jsonplaceholder_list_posts,
    jsonplaceholder_list_users,
    jsonplaceholder_toolkit,
)

__version__ = "0.1.0"

__all__ = [
    "Client",
    "Session",
    "Tool",
    "define_tool",
    "validate_args",
    "ToolContext",
    "AgentToolsError",
    "AuthenticationError",
    "ConfigurationError",
    "ProviderNotInstalledError",
    "ToolExecutionError",
    "ToolNotFoundError",
    "ToolkitNotFoundError",
    "ValidationError",
    "InMemoryCredentialStore",
    "assert_credentials",
    "all_tools",
    "builtin_toolkits",
    "get_toolkit",
    "list_toolkit_names",
    "register_toolkit",
    "hackernews_toolkit",
    "hackernews_search",
    "hackernews_top_stories",
    "hackernews_get_item",
    "jsonplaceholder_toolkit",
    "jsonplaceholder_list_posts",
    "jsonplaceholder_get_post",
    "jsonplaceholder_list_users",
    "jsonplaceholder_create_post",
    "__version__",
]
