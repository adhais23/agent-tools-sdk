# Installation

## TypeScript

**Requirements:** Node 18 or newer.

```bash
npm install @adhais23/agenttools
```

From source (this repo):

```bash
cd ts
npm install
npm run build        # emits dist/cjs (CommonJS) and dist/esm (ESM)
npm test             # build + 55 tests
```

The package ships both builds:

```json
{
  "main": "./dist/cjs/src/index.js",
  "module": "./dist/esm/src/index.js",
  "types": "./dist/cjs/src/index.d.ts"
}
```

```js
// CommonJS
const { Client } = require("agenttools");
// ESM
import { Client } from "agenttools";
```

### Provider SDKs (all optional)

Install only the frameworks you use. The SDK never hard-requires them;
adapters degrade with a `ProviderNotInstalledError` naming the missing
package when you ask for native tool objects.

```bash
npm install @openai/agents zod        # OpenAI Agents native tools
npm install @anthropic-ai/sdk         # Anthropic (declarations need nothing)
npm install @langchain/core zod       # LangChain / LangGraph native tools
npm install llamaindex                # LlamaIndex native tools
npm install ai zod                    # Vercel AI SDK native tools
npm install @google/generative-ai     # Gemini (declarations need nothing)
```

CrewAI and AutoGen have no official TypeScript SDK — in TypeScript use
the portable declarations; native wrappers live in the Python package.

## Python

**Requirements:** Python 3.9 or newer. No required dependencies.

```bash
pip install agenttools-sdk
```

From source (this repo):

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -e python/
PYTHONPATH=src python -m unittest discover -s python/tests -v
```

### Provider SDKs (all optional)

```bash
pip install agenttools-sdk[openai-agents]
pip install agenttools-sdk[anthropic]
pip install agenttools-sdk[langchain]      # LangChain / LangGraph
pip install agenttools-sdk[llamaindex]
pip install agenttools-sdk[gemini]
pip install agenttools-sdk[crewai]
pip install agenttools-sdk[autogen]
pip install agenttools-sdk[all-providers]  # everything at once
```

The Vercel AI SDK is TypeScript-only — in Python use the portable
declarations or the TypeScript adapter.

## API keys

No key is needed for the built-in public toolkits. The client accepts an
optional key for a hosted backend:

```typescript
new Client({ apiKey: "…" })          // explicit
new Client()                          // reads AGENT_TOOLS_API_KEY
```

```python
Client(api_key="…")
Client()  # reads AGENT_TOOLS_API_KEY
```

Never commit a real key. Copy `.env.example` to `.env` and keep it out of
git (it is already in `.gitignore`).
