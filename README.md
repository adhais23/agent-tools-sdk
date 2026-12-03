# AgentTools

Give your AI agents real tools without wiring every integration by hand.

AgentTools is a small, original SDK (TypeScript + Python) in the style of
Composio: one client, one way to get tools, one way to hand them to an
agent. It ships with sessions per user, tool search, toolkit lookup, tool
execution, typed errors, and adapters for nine agent frameworks. Provider
SDKs are optional peer dependencies — the portable function declarations
always work without them.

> **Honest scope.** AgentTools is a client-side framework, not a hosted
> 1000-app backend. The built-in toolkits call public, no-key APIs
> (Hacker News, JSONPlaceholder). For apps that need OAuth (Gmail, GitHub,
> Slack, …) *you* connect your users' accounts and hand the resulting
> tokens to the SDK — it stores them per user and passes them to tools.
> It never phones home with them. See [docs/providers.md](docs/providers.md)
> and [docs/custom-toolkit.md](docs/custom-toolkit.md).

## Install

```bash
# TypeScript (Node 18+)
npm install @adhais23/agenttools
# or from this repo:
cd ts && npm install && npm run build

# Python (3.9+)
pip install agenttools-sdk
# or from this repo:
pip install -e python/
```

No API key is needed for the built-in public toolkits. If you point the
SDK at a hosted backend later, pass a key or set `AGENT_TOOLS_API_KEY`.
See [docs/installation.md](docs/installation.md).

## Quick start

```typescript
import { Client } from "agenttools";

const client = new Client({ apiKey: process.env.AGENT_TOOLS_API_KEY });
const session = client.session("user_123");

// Tools for one toolkit…
const tools = await session.tools({ toolkit: "hackernews" });
// …or search across all of them.
const found = await client.searchTools("search hacker news");

// Execute one directly.
const result = await session.execute("hackernews_search", { query: "AI agents" });
```

```python
from agenttools import Client

client = Client(api_key=os.environ.get("AGENT_TOOLS_API_KEY"))
session = client.session("user_123")

tools = session.tools(toolkit="hackernews")
found = client.search_tools("search hacker news")

result = session.execute("hackernews_search", {"query": "AI agents"})
```

## Hand the tools to an agent

```typescript
import { convertTools } from "agenttools/providers";

const declarations = convertTools(tools, "anthropic"); // or "openai-agents", "langchain", ...
```

```python
from agenttools.providers import convert_tools

declarations = convert_tools(tools, "anthropic")
```

| Provider | TS | Python | Native objects need |
| --- | --- | --- | --- |
| OpenAI Agents | ✅ | ✅ | `@openai/agents` / `openai-agents` (+ `zod` in TS) |
| Anthropic | ✅ | ✅ | nothing — declarations *are* the tools |
| LangChain | ✅ | ✅ | `@langchain/core` / `langchain-core` (+ `zod` in TS) |
| LangGraph | ✅ | ✅ | same as LangChain |
| LlamaIndex | ✅ | ✅ | `llamaindex` / `llama-index` |
| Vercel AI SDK | ✅ | declarations only | `ai` + `zod` (TS only) |
| Gemini | ✅ | ✅ | nothing — declarations *are* the tools |
| CrewAI | declarations only | ✅ | `crewai` (Python) |
| AutoGen | declarations only | ✅ | `pyautogen` (Python) |

Full setup per provider: [docs/providers.md](docs/providers.md).

## Working example

An agent answers *"What are the top stories about AI agents today?"*
with **live** Hacker News data — no LLM key needed in tools-only mode,
real function-calling loop when `OPENAI_API_KEY` is set.

```bash
# TypeScript
cd ts && npm run example
# Python
cd python && PYTHONPATH=src python examples/hackernews_agent.py
```

## Docs

- [Installation](docs/installation.md) — both languages, from npm/PyPI or source
- [Quick start](docs/quickstart.md) — sessions, tools, search, execution, auth
- [Providers](docs/providers.md) — setup table for all nine frameworks
- [Adding a custom provider](docs/custom-provider.md)
- [Adding a custom toolkit](docs/custom-toolkit.md)
- [Error reference](docs/errors.md)

## Tests

```bash
cd ts && npm test        # 57 tests (56 pass, 1 skipped — covered by the native smoke test), node:test, no network (mocked fetch)
cd python && PYTHONPATH=src python -m unittest discover -s tests -v   # 50 tests
```

## Project layout

```
agenttools/
├── ts/            TypeScript package (ESM + CJS builds)
│   ├── src/       client, session, tool, auth, toolkits, providers
│   ├── test/      node:test suites
│   └── examples/  hackernews-agent.ts
├── python/        Python package (pip-installable, src layout)
│   ├── src/agenttools/
│   ├── tests/     unittest suites
│   └── examples/  hackernews_agent.py
├── docs/          installation, quickstart, providers, custom guides, errors
└── README.md
```

## License

MIT — see [LICENSE](LICENSE).
