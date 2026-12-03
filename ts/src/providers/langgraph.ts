import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";
import { toLangChainNativeTools, toLangChainSchema } from "./langchain.js";

/**
 * LangGraph adapter.
 *
 * LangGraph consumes LangChain tools directly — a graph node's tools are the
 * same `DynamicStructuredTool` instances (or the same bindTools definitions).
 * This adapter is therefore the LangChain adapter under a LangGraph name,
 * so `convertTools(tools, "langgraph")` works exactly as developers expect.
 */
export function toLangGraphSchema(tools: Tool[]): Record<string, unknown>[] {
  return toLangChainSchema(tools);
}

export function toLangGraphTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toLangGraphSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "LangGraph uses LangChain tools. Pass declarations to bindTools(), or use toLangGraphNativeTools() for tool instances (needs npm install @langchain/core zod).",
  };
}

export async function toLangGraphNativeTools(tools: Tool[]): Promise<unknown[]> {
  return toLangChainNativeTools(tools);
}

export const langgraphAdapter: ProviderAdapter = {
  name: "langgraph",
  packageName: "@langchain/core",
  installHint: "npm install @langchain/core @langchain/langgraph zod",
  toSchema: toLangGraphSchema,
  toTools: toLangGraphTools,
  toNativeTools: toLangGraphNativeTools,
};
