# Quick start

## 1. Create a client

```typescript
import { Client } from "agenttools";
const client = new Client({ apiKey: process.env.AGENT_TOOLS_API_KEY });
```

```python
from agenttools import Client
client = Client(api_key=os.environ.get("AGENT_TOOLS_API_KEY"))
```

The key is optional — the built-in public toolkits work without one.

## 2. Open a session for a user

Sessions scope tools, accounts, and executions to one user ID. Use your
application's stable user ID in production; the same ID always returns
the same session, so connected accounts persist.

```typescript
const session = client.session("user_123");
// Composio-style equivalent:
const same = client.sessions.create("user_123");
```

```python
session = client.session("user_123")
same = client.sessions.create("user_123")
```

## 3. Get tools

```typescript
const hnTools = await session.tools({ toolkit: "hackernews" });
const all = await session.tools();
```

```python
hn_tools = session.tools(toolkit="hackernews")
all_tools = session.tools()
```

## 4. Search for tools

```typescript
const tools = await client.searchTools("search hacker news", { limit: 5 });
```

```python
tools = client.search_tools("search hacker news", limit=5)
```

Search matches tool names first, then descriptions, and normalises
hyphens/underscores (`front-page` matches `front page`).

## 5. Execute a tool

```typescript
const result = await session.execute("hackernews_search", { query: "AI agents" });
// Or without a session:
const result2 = await client.execute("hackernews_search", { query: "AI agents" });
```

```python
result = session.execute("hackernews_search", {"query": "AI agents"})
result2 = client.execute("hackernews_search", {"query": "AI agents"})
```

Arguments are validated against the tool's JSON Schema first — a missing
or mistyped argument raises `ValidationError` naming the argument.

## 6. Hand tools to an agent

```typescript
import { convertTools, toProviderTools } from "agenttools/providers";

const declarations = convertTools(tools, "anthropic");
const { execute } = toProviderTools(tools, "openai-agents");
// execute(name, args) runs the tool and returns its result.
```

```python
from agenttools.providers import convert_tools, to_provider_tools

declarations = convert_tools(tools, "anthropic")
bundle = to_provider_tools(tools, "openai-agents")
result = bundle["execute"]("hackernews_search", {"query": "AI agents"})
```

## 7. Connect a third-party account (OAuth apps)

AgentTools does not run OAuth for you. Complete the provider's OAuth
flow in your app, then hand the resulting tokens to the SDK:

```typescript
await session.connectAccount("gmail", { accessToken: "ya29.…" });
```

```python
session.connect_account("gmail", {"access_token": "ya29.…"})
```

Credentials are stored in memory by default and passed to tool executors
as `ctx.credentials`. For production, plug in your own store:

```typescript
client.setCredentialStore(myEncryptedStore);
```

```python
client.set_credential_store(my_encrypted_store)
```

See [docs/custom-toolkit.md](custom-toolkit.md) for how a toolkit reads
those credentials, and [docs/errors.md](errors.md) for what happens when
arguments, tools, or credentials are wrong.
