# Providers

Every adapter has the same three operations:

| Operation | What it returns | Needs the provider SDK? |
| --- | --- | --- |
| `to<Provider>Schema(tools)` / `convert_tools(tools, "<provider>")` | The provider's function declarations (JSON) | Never |
| `to<Provider>Tools(tools)` / `to_provider_tools(tools, "<provider>")` | Declarations + one `execute(name, args)` dispatcher | Never |
| `to<Provider>NativeTools(tools)` / `to_provider_native_tools(tools, "<provider>")` | The provider SDK's own tool objects | Yes — otherwise `ProviderNotInstalledError` naming the package |

## Setup table

### OpenAI Agents

```bash
npm install @openai/agents zod
pip install agenttools-sdk[openai-agents]
```

Declarations are OpenAI function definitions (`type: "function"`). Native
tools are the Agents SDK's `tool()` / `FunctionTool` objects.

### Anthropic

```bash
npm install @anthropic-ai/sdk   # only for the Anthropic client itself
pip install agenttools-sdk[anthropic]
```

No tool class exists — tools **are** the `input_schema` declarations.
Pass them as `tools` to `client.messages.create()` and route `tool_use`
blocks through `execute()`.

```typescript
const { execute } = toProviderTools(tools, "anthropic");
// for each tool_use block: await execute(block.name, block.input)
```

### LangChain

```bash
npm install @langchain/core zod
pip install agenttools-sdk[langchain]
```

Native tools are `DynamicStructuredTool` (TS) / `StructuredTool`
(Python). Declarations work with `model.bindTools()`.

### LangGraph

```bash
npm install @langchain/core @langchain/langgraph zod
pip install agenttools-sdk[langgraph]
```

LangGraph consumes LangChain tools directly — this adapter is the
LangChain adapter under a LangGraph name. Pass the tools to your graph
nodes exactly as you would LangChain tools.

### LlamaIndex

```bash
npm install llamaindex
pip install agenttools-sdk[llamaindex]
```

Native tools are `FunctionTool` instances. Declarations carry the
`FunctionTool` metadata (name, description, JSON Schema parameters).

### Vercel AI SDK

```bash
npm install ai zod
```

TypeScript only — there is no Python `ai` package. In Python use the
portable declarations, or the TypeScript adapter for native `tool()`
objects ready for `generateText({ tools })` / `streamText({ tools })`.

### Gemini

```bash
npm install @google/generative-ai
pip install agenttools-sdk[gemini]
```

Declarations are `FunctionDeclaration` objects with OpenAPI-style
uppercase types (`STRING`, `INTEGER`, …). Pass them as
`functionDeclarations` to the model. No wrapper class is needed, so the
native form is the schema form.

### CrewAI

```bash
pip install agenttools-sdk[crewai]
```

Python only — CrewAI has no official TypeScript SDK. Native tools are
`BaseTool` subclasses built from the tool definitions. In TypeScript,
use the portable declarations.

### AutoGen

```bash
pip install agenttools-sdk[autogen]
```

Python only — AutoGen has no official TypeScript SDK. The adapter gives
you the OpenAI-style declarations for `llm_config={"tools": ...}` and a
function map for `agent.register_for_execution(functions)`.

## The agent loop, in one pattern

Every provider boils down to the same loop:

1. Convert tools to declarations.
2. Send declarations + the user question to the model.
3. When the model calls a tool, run `execute(name, args)` and send the
   result back.
4. Repeat until the model answers without a tool call.

See `ts/examples/hackernews-agent.ts` and
`python/examples/hackernews_agent.py` for a complete working loop
(OpenAI) and a tools-only mode that needs no LLM key.
