import type { Tool } from "../tool.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";

/**
 * Anthropic (Claude) adapter.
 *
 * Anthropic has no tool class — tools ARE the `input_schema` declarations,
 * passed to `client.messages.create({ tools })`. So the native form is the
 * schema form; no extra package is ever needed.
 */
export function toAnthropicSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    name: t.slug,
    description: t.description,
    input_schema: t.parameters,
  }));
}

export function toAnthropicTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toAnthropicSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "Pass declarations as `tools` to client.messages.create() and route tool_use blocks through execute(). No extra package needed.",
  };
}

export async function toAnthropicNativeTools(tools: Tool[]): Promise<unknown[]> {
  return toAnthropicSchema(tools);
}

export const anthropicAdapter: ProviderAdapter = {
  name: "anthropic",
  packageName: "",
  installHint: "",
  toSchema: toAnthropicSchema,
  toTools: toAnthropicTools,
  toNativeTools: toAnthropicNativeTools,
};
