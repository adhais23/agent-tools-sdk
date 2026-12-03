# agenttools — TypeScript

Give your AI agents real tools without wiring every integration by hand.

Full documentation lives in the repository root: [README.md](../README.md)
and [docs/](../docs/) — installation, quick start, providers, custom
provider/toolkit guides, and the error reference.

```bash
npm install
npm run build   # dist/cjs (CommonJS) + dist/esm (ESM)
npm test        # build + tests (node:test, mocked fetch, no network)
npm run example # live Hacker News example (tools-only mode, no LLM key)
```

```typescript
import { Client } from "agenttools";
import { convertTools } from "agenttools/providers";

const client = new Client({ apiKey: process.env.AGENT_TOOLS_API_KEY });
const session = client.session("user_123");
const tools = await session.tools({ toolkit: "hackernews" });
const declarations = convertTools(tools, "anthropic");
const result = await session.execute("hackernews_search", { query: "AI agents" });
```
