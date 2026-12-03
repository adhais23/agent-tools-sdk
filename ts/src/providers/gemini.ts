import type { Tool } from "../tool.js";
import type { JsonSchemaProperty } from "../types.js";
import { buildDispatcher, type ProviderAdapter, type ProviderTools, type ProviderToolsOptions } from "./types.js";

/**
 * Google Gemini adapter (`@google/generative-ai`).
 *
 * Gemini's FunctionDeclaration parameters use OpenAPI-style types
 * (STRING, NUMBER, INTEGER, BOOLEAN, ARRAY, OBJECT), so this adapter maps
 * our lowercase JSON Schema types to Gemini's uppercase ones. The model
 * accepts the declarations directly — no wrapper class is needed, so the
 * native form is the schema form.
 */

function mapType(type: JsonSchemaProperty["type"]): string {
  switch (type) {
    case "string":
      return "STRING";
    case "number":
      return "NUMBER";
    case "integer":
      return "INTEGER";
    case "boolean":
      return "BOOLEAN";
    case "array":
      return "ARRAY";
    case "object":
      return "OBJECT";
    default:
      return "STRING";
  }
}

function mapProperty(prop: JsonSchemaProperty): Record<string, unknown> {
  const out: Record<string, unknown> = { type: mapType(prop.type) };
  if (prop.description) out.description = prop.description;
  if (prop.enum !== undefined) out.enum = prop.enum;
  if (prop.items) out.items = mapProperty(prop.items);
  if (prop.properties) {
    out.properties = Object.fromEntries(
      Object.entries(prop.properties).map(([k, v]) => [k, mapProperty(v)]),
    );
  }
  if (prop.required) out.required = prop.required;
  return out;
}

export function toGeminiSchema(tools: Tool[]): Record<string, unknown>[] {
  return tools.map((t) => ({
    name: t.slug,
    description: t.description,
    parameters: {
      type: "OBJECT",
      properties: Object.fromEntries(
        Object.entries(t.parameters.properties).map(([k, v]) => [k, mapProperty(v)]),
      ),
      required: t.parameters.required ?? [],
    },
  }));
}

export function toGeminiTools(tools: Tool[], opts?: ProviderToolsOptions): ProviderTools {
  return {
    declarations: toGeminiSchema(tools),
    execute: buildDispatcher(tools, opts),
    notice:
      "Pass declarations as functionDeclarations: model.startChat({ tools: [{ functionDeclarations: declarations }] }). No extra package needed for declarations.",
  };
}

export async function toGeminiNativeTools(tools: Tool[]): Promise<unknown[]> {
  return toGeminiSchema(tools);
}

export const geminiAdapter: ProviderAdapter = {
  name: "gemini",
  packageName: "@google/generative-ai",
  installHint: "npm install @google/generative-ai",
  toSchema: toGeminiSchema,
  toTools: toGeminiTools,
  toNativeTools: toGeminiNativeTools,
};
