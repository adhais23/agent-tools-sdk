import { AgentToolsError, ProviderNotInstalledError } from "../errors.js";
import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";

/**
 * LlamaIndex adapter (`llamaindex`).
 *
 * Portable form: FunctionTool metadata (name, description, JSON Schema
 * parameters). Native form: `FunctionTool` instances (needs `llamaindex`).
 */
export function toLlamaIndexSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    name: t.slug,
    description: t.description,
    parameters: t.parameters,
  }));
}

export function toLlamaIndexTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toLlamaIndexSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "Use declarations as FunctionTool metadata, or toLlamaIndexNativeTools() for FunctionTool instances (needs npm install llamaindex).",
  };
}

export async function toLlamaIndexNativeTools(tools: Tool[]): Promise<unknown[]> {
  let pkg: any;
  try {
    pkg = await import("llamaindex");
  } catch {
    throw new ProviderNotInstalledError(
      "llamaindex",
      "llamaindex",
      "npm install llamaindex",
    );
  }
  if (typeof pkg.FunctionTool !== "function") {
    throw new AgentToolsError(
      'The installed "llamaindex" package does not export FunctionTool. Use toLlamaIndexSchema() declarations instead.',
      "PROVIDER_API_MISMATCH",
    );
  }
  return tools.map((t) => {
    try {
      return new pkg.FunctionTool(
        async (args: Record<string, unknown>) => t.execute(args),
        { name: t.slug, description: t.description, parameters: t.parameters },
      );
    } catch (err) {
      throw new AgentToolsError(
        `llamaindex FunctionTool construction failed for "${t.slug}": ${err instanceof Error ? err.message : String(err)}. ` +
          "The installed llamaindex version may differ — use toLlamaIndexSchema() declarations instead.",
        "PROVIDER_API_MISMATCH",
        err,
      );
    }
  });
}

export const llamaindexAdapter: ProviderAdapter = {
  name: "llamaindex",
  packageName: "llamaindex",
  installHint: "npm install llamaindex",
  toSchema: toLlamaIndexSchema,
  toTools: toLlamaIndexTools,
  toNativeTools: toLlamaIndexNativeTools,
};
