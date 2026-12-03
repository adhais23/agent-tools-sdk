import { AgentToolsError, ProviderNotInstalledError } from "../errors.js";
import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";
import { jsonSchemaToZod } from "./zod.js";

/**
 * OpenAI Agents SDK (`@openai/agents`) adapter.
 *
 * Portable form: OpenAI chat-completions function definitions — usable with
 * the OpenAI API directly and with most OpenAI-compatible frameworks.
 * Native form: the Agents SDK's `tool()` objects (needs `@openai/agents`
 * and `zod` installed).
 */
export function toOpenAIAgentsSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    type: "function",
    name: t.slug,
    description: t.description,
    parameters: t.parameters,
  }));
}

export function toOpenAIAgentsTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toOpenAIAgentsSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "Pass declarations to the OpenAI API and route calls through execute(). " +
      "For Agents SDK tool() objects, use toOpenAIAgentsNativeTools() (needs npm install @openai/agents zod).",
  };
}

export async function toOpenAIAgentsNativeTools(tools: Tool[]): Promise<unknown[]> {
  let pkg: any;
  try {
    pkg = await import("@openai/agents");
  } catch {
    throw new ProviderNotInstalledError(
      "openai-agents",
      "@openai/agents",
      "npm install @openai/agents zod",
    );
  }
  if (typeof pkg.tool !== "function") {
    throw new AgentToolsError(
      'The installed "@openai/agents" package does not export tool(). Use toOpenAIAgentsSchema() declarations instead.',
      "PROVIDER_API_MISMATCH",
    );
  }
  return Promise.all(
    tools.map(async (t) => {
      const parameters = await jsonSchemaToZod(t.parameters, "openai-agents");
      return pkg.tool({
        name: t.slug,
        description: t.description,
        parameters,
        execute: async (args: Record<string, unknown>) => t.execute(args),
      });
    }),
  );
}

export const openaiAgentsAdapter: ProviderAdapter = {
  name: "openai-agents",
  packageName: "@openai/agents",
  installHint: "npm install @openai/agents zod",
  toSchema: toOpenAIAgentsSchema,
  toTools: toOpenAIAgentsTools,
  toNativeTools: toOpenAIAgentsNativeTools,
};
