import { ProviderNotInstalledError } from "../errors.js";
import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";

/**
 * CrewAI adapter.
 *
 * CrewAI is Python-first and has no official TypeScript SDK, so in
 * TypeScript this adapter gives you the portable tool definitions (name,
 * description, JSON Schema parameters) plus the shared execute dispatcher.
 * The native `BaseTool` wrapper lives in the Python adapter
 * (`agenttools.providers.crewai`). `toCrewAINativeTools()` says so plainly
 * instead of pretending a TS package exists.
 */
export function toCrewAISchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    name: t.slug,
    description: t.description,
    parameters: t.parameters,
  }));
}

export function toCrewAITools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toCrewAISchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "CrewAI is Python-first: use the Python adapter (pip install crewai) for native BaseTool objects, or port these declarations into your own BaseTool subclass.",
  };
}

export async function toCrewAINativeTools(_tools: Tool[]): Promise<unknown[]> {
  throw new ProviderNotInstalledError(
    "crewai",
    "crewai (Python package — no official TypeScript SDK exists)",
    "pip install crewai  # then use the Python adapter: agenttools.providers.crewai",
  );
}

export const crewaiAdapter: ProviderAdapter = {
  name: "crewai",
  packageName: "crewai",
  installHint: "pip install crewai  # Python adapter",
  toSchema: toCrewAISchema,
  toTools: toCrewAITools,
  toNativeTools: toCrewAINativeTools,
};
