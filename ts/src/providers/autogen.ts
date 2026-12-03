import { ProviderNotInstalledError } from "../errors.js";
import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";

/**
 * AutoGen adapter.
 *
 * AutoGen registers tools as plain functions plus OpenAI-style function
 * definitions in `llm_config`. This adapter gives you both: the declarations
 * for `llm_config: { tools }` and the dispatcher for
 * `register_for_execution()`. AutoGen has no official TypeScript SDK, so the
 * native wrapper lives in the Python adapter (`agenttools.providers.autogen`).
 */
export function toAutoGenSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    type: "function",
    function: {
      name: t.slug,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}

export function toAutoGenTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toAutoGenSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "Use declarations in llm_config tools and register execute() via register_for_execution(). Native AutoGen wrappers live in the Python adapter (pip install pyautogen).",
  };
}

export async function toAutoGenNativeTools(_tools: Tool[]): Promise<unknown[]> {
  throw new ProviderNotInstalledError(
    "autogen",
    "pyautogen (Python package — no official TypeScript SDK exists)",
    "pip install pyautogen  # then use the Python adapter: agenttools.providers.autogen",
  );
}

export const autogenAdapter: ProviderAdapter = {
  name: "autogen",
  packageName: "pyautogen",
  installHint: "pip install pyautogen  # Python adapter",
  toSchema: toAutoGenSchema,
  toTools: toAutoGenTools,
  toNativeTools: toAutoGenNativeTools,
};
