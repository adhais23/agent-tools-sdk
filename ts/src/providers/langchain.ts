import { AgentToolsError, ProviderNotInstalledError } from "../errors.js";
import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";
import { jsonSchemaToZod } from "./zod.js";

/**
 * LangChain adapter (`@langchain/core`).
 *
 * Portable form: OpenAI-style function definitions, which LangChain accepts
 * via `convertToOpenAITool` / bindTools. Native form: `DynamicStructuredTool`
 * instances (needs `@langchain/core` and `zod`).
 */
export function toLangChainSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    name: t.slug,
    description: t.description,
    parameters: t.parameters,
  }));
}

export function toLangChainTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toLangChainSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "Use declarations with model.bindTools(), or toLangChainNativeTools() for DynamicStructuredTool instances (needs npm install @langchain/core zod).",
  };
}

export async function toLangChainNativeTools(tools: Tool[]): Promise<unknown[]> {
  let pkg: any;
  try {
    pkg = await import("@langchain/core/tools");
  } catch {
    throw new ProviderNotInstalledError(
      "langchain",
      "@langchain/core",
      "npm install @langchain/core zod",
    );
  }
  if (typeof pkg.DynamicStructuredTool !== "function") {
    throw new AgentToolsError(
      'The installed "@langchain/core" package does not export DynamicStructuredTool. Use toLangChainSchema() declarations instead.',
      "PROVIDER_API_MISMATCH",
    );
  }
  return Promise.all(
    tools.map(async (t) => {
      const schema = await jsonSchemaToZod(t.parameters, "langchain");
      return new pkg.DynamicStructuredTool({
        name: t.slug,
        description: t.description,
        schema,
        func: async (args: Record<string, unknown>) =>
          JSON.stringify(await t.execute(args)),
      });
    }),
  );
}

export const langchainAdapter: ProviderAdapter = {
  name: "langchain",
  packageName: "@langchain/core",
  installHint: "npm install @langchain/core zod",
  toSchema: toLangChainSchema,
  toTools: toLangChainTools,
  toNativeTools: toLangChainNativeTools,
};
