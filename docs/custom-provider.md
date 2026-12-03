# Adding a custom provider

A provider adapter is three functions plus a registry entry. Copy the
Anthropic adapter — it is the smallest — and change the schema mapping.

## TypeScript

Create `ts/src/providers/myprovider.ts`:

```typescript
import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools } from "./types.js";

export function toMyProviderSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    // Whatever shape this provider's function declarations need.
    name: t.slug,
    description: t.description,
    parameters: t.parameters,
  }));
}

export function toMyProviderTools(tools: Tool[]): ProviderTools {
  return {
    declarations: toMyProviderSchema(tools),
    execute: buildDispatcher(tools),
  };
}

export async function toMyProviderNativeTools(tools: Tool[]): Promise<unknown[]> {
  // If the provider has an SDK, dynamic-import it here and throw
  // ProviderNotInstalledError when it is missing (see openai-agents.ts).
  // If it has no tool class, just return the declarations like Anthropic.
  return toMyProviderSchema(tools);
}

export const myProviderAdapter: ProviderAdapter = {
  name: "myprovider",
  packageName: "my-provider-sdk",          // "" when none exists
  installHint: "npm install my-provider-sdk",
  toSchema: toMyProviderSchema,
  toTools: toMyProviderTools,
  toNativeTools: toMyProviderNativeTools,
};
```

Then register it in `ts/src/providers/index.ts` (`PROVIDERS` record) and
export it. `convertTools(tools, "myprovider")` works immediately.

## Python

Create `python/src/agenttools/providers/myprovider.py` with
`to_myprovider_schema(tools)`, `to_myprovider_tools(tools,
http_client=None)`, and `to_myprovider_native_tools(tools)`, then add an
entry to `PROVIDERS` in `python/src/agenttools/providers/__init__.py`.

## Rules for a good adapter

1. **Pure conversion first.** `toSchema` must never import the provider
   SDK — it works everywhere, including in tests with no network.
2. **One dispatcher.** Reuse `buildDispatcher(tools)` / `build_dispatcher`
   instead of writing your own execution path, so errors stay typed.
3. **Degrade with a named error.** When the SDK is missing, raise
   `ProviderNotInstalledError` with the exact package name and install
   command. Never silently return an empty list.
4. **No new hard dependencies.** The provider SDK is an optional peer
   dependency in `package.json` / an extra in `pyproject.toml`.
5. **Add a test.** Cover the schema shape and the missing-SDK error in
   `ts/test/providers.test.ts` / `python/tests/test_providers.py`.
