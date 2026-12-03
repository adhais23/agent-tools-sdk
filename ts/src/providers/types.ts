import { ToolNotFoundError } from "../errors.js";
import type { Tool } from "../tool.js";
import type { ToolContext } from "../types.js";

/** Options for building a provider tool set (fetch injection, user scope). */
export interface ProviderToolsOptions {
  /** Fetch implementation for tool execution (defaults to global fetch). */
  fetch?: typeof fetch;
  /** The user the tools run as. */
  userId?: string;
  /** Credentials for the tools' toolkits. */
  credentials?: Record<string, unknown>;
}

/**
 * What every provider adapter produces.
 *
 * - `declarations` — the provider's native function-declaration JSON. Pass
 *   these to the provider's API / agent framework. They never need the
 *   provider SDK to be installed.
 * - `execute` — one dispatcher for tool calls: `execute(name, args)` runs the
 *   matching SDK tool and returns its result. Wire it into your agent loop.
 * - `nativeTools` — the provider SDK's own tool objects, when the adapter
 *   could build them (see `to<Provider>NativeTools()`). Absent when the
 *   provider SDK is not installed.
 */
export interface ProviderTools {
  declarations: unknown[];
  execute: (name: string, args?: Record<string, unknown>) => Promise<unknown>;
  nativeTools?: unknown[];
  /** Human-readable note, e.g. how to enable native tools. */
  notice?: string;
}

/** A provider adapter: pure conversion plus an optional native wrapper. */
export interface ProviderAdapter {
  /** Lowercase provider key, e.g. "openai-agents". */
  name: string;
  /** The provider SDK package the native wrapper needs ("" when none). */
  packageName: string;
  /** How to install it, e.g. "npm install @openai/agents". */
  installHint: string;
  /** Pure conversion to the provider's function declarations. */
  toSchema: (tools: Tool[]) => unknown[];
  /** Declarations + one execute dispatcher. Always works. */
  toTools: (tools: Tool[], opts?: ProviderToolsOptions) => ProviderTools;
  /** Provider SDK tool objects. Throws ProviderNotInstalledError when missing. */
  toNativeTools: (tools: Tool[]) => Promise<unknown[]>;
}

/** Build the shared `execute(name, args)` dispatcher for a tool list. */
export function buildDispatcher(tools: Tool[], opts: ProviderToolsOptions = {}) {
  const bySlug = new Map(tools.map((t) => [t.slug, t]));
  return async (name: string, args: Record<string, unknown> = {}): Promise<unknown> => {
    const tool = bySlug.get(name);
    if (!tool) {
      throw new ToolNotFoundError(name, [...bySlug.keys()]);
    }
    const ctx: Partial<ToolContext> = {
      userId: opts.userId,
      credentials: opts.credentials,
    };
    if (opts.fetch) ctx.fetch = opts.fetch;
    return tool.execute(args, ctx);
  };
}
