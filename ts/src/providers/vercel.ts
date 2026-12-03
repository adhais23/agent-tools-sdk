import { AgentToolsError, ProviderNotInstalledError } from "../errors.js";
import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";
import { jsonSchemaToZod } from "./zod.js";

/**
 * Vercel AI SDK adapter (`ai`).
 *
 * Portable form: tool definitions (name, description, JSON Schema
 * parameters). Native form: the AI SDK's `tool()` objects (needs `ai` and
 * `zod`), ready for `generateText({ tools })` / `streamText({ tools })`.
 */
export function toVercelSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    name: t.slug,
    description: t.description,
    parameters: t.parameters,
  }));
}

export function toVercelTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toVercelSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "Pass the declarations' name/description/parameters into the AI SDK's tool() helper, or use toVercelNativeTools() (needs npm install ai zod).",
  };
}

export async function toVercelNativeTools(tools: Tool[]): Promise<unknown[]> {
  let pkg: any;
  try {
    pkg = await import("ai");
  } catch {
    throw new ProviderNotInstalledError("vercel", "ai", "npm install ai zod");
  }
  if (typeof pkg.tool !== "function") {
    throw new AgentToolsError(
      'The installed "ai" package does not export tool(). Use toVercelSchema() declarations instead.',
      "PROVIDER_API_MISMATCH",
    );
  }
  return Promise.all(
    tools.map(async (t) => {
      const parameters = await jsonSchemaToZod(t.parameters, "vercel");
      return pkg.tool({
        description: t.description,
        parameters,
        execute: async (args: Record<string, unknown>) => t.execute(args),
      });
    }),
  );
}

export const vercelAdapter: ProviderAdapter = {
  name: "vercel",
  packageName: "ai",
  installHint: "npm install ai zod",
  toSchema: toVercelSchema,
  toTools: toVercelTools,
  toNativeTools: toVercelNativeTools,
};
