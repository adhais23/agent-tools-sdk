import { AgentToolsError } from "../errors.js";
import type { Tool } from "../tool.js";
import { anthropicAdapter } from "./anthropic.js";
import { autogenAdapter } from "./autogen.js";
import { crewaiAdapter } from "./crewai.js";
import { geminiAdapter } from "./gemini.js";
import { langchainAdapter } from "./langchain.js";
import { langgraphAdapter } from "./langgraph.js";
import { llamaindexAdapter } from "./llamaindex.js";
import { openaiAgentsAdapter } from "./openai-agents.js";
import { vercelAdapter } from "./vercel.js";
import type { ProviderAdapter, ProviderTools, ProviderToolsOptions } from "./types.js";

/**
 * Provider adapters — one per supported agent framework.
 *
 * Every adapter has the same three operations:
 * - `toSchema(tools)` — pure conversion to the provider's function
 *   declarations. Always works, no provider SDK needed.
 * - `toTools(tools)` — declarations + one `execute(name, args)` dispatcher.
 * - `toNativeTools(tools)` — the provider SDK's own tool objects. Throws
 *   ProviderNotInstalledError (naming the missing package) when the SDK
 *   is not installed.
 *
 * Provider SDKs are optional peer dependencies — never hard-required.
 */
export const PROVIDERS: Record<string, ProviderAdapter> = {
  "openai-agents": openaiAgentsAdapter,
  anthropic: anthropicAdapter,
  langchain: langchainAdapter,
  langgraph: langgraphAdapter,
  llamaindex: llamaindexAdapter,
  vercel: vercelAdapter,
  gemini: geminiAdapter,
  crewai: crewaiAdapter,
  autogen: autogenAdapter,
};

/** Provider keys this SDK knows about. */
export const PROVIDER_NAMES: string[] = Object.keys(PROVIDERS);

function getAdapter(provider: string): ProviderAdapter {
  const adapter = PROVIDERS[provider];
  if (!adapter) {
    throw new AgentToolsError(
      `Unknown provider "${provider}". Supported providers: ${PROVIDER_NAMES.join(", ")}. ` +
        "See docs/providers.md and docs/custom-provider.md to add your own.",
      "UNKNOWN_PROVIDER",
    );
  }
  return adapter;
}

/** Convert tools to a provider's function declarations (pure, no SDK needed). */
export function convertTools(tools: Tool[], provider: string): unknown[] {
  return getAdapter(provider).toSchema(tools);
}

/** Declarations + one execute dispatcher for a provider. Always works. */
export function toProviderTools(
  tools: Tool[],
  provider: string,
  opts?: ProviderToolsOptions,
): ProviderTools {
  return getAdapter(provider).toTools(tools, opts);
}

/**
 * The provider SDK's own tool objects.
 * Throws ProviderNotInstalledError (naming the package) when it is missing.
 */
export async function toProviderNativeTools(
  tools: Tool[],
  provider: string,
): Promise<unknown[]> {
  return getAdapter(provider).toNativeTools(tools);
}

export {
  anthropicAdapter,
  autogenAdapter,
  crewaiAdapter,
  geminiAdapter,
  langchainAdapter,
  langgraphAdapter,
  llamaindexAdapter,
  openaiAgentsAdapter,
  vercelAdapter,
};
export type { ProviderAdapter, ProviderTools, ProviderToolsOptions } from "./types.js";
export { jsonSchemaToZod } from "./zod.js";
