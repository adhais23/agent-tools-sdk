import { ProviderNotInstalledError } from "../errors.js";
import type { JsonSchemaProperty, ToolParameterSchema } from "../types.js";

/**
 * Convert our JSON Schema subset to a Zod object schema.
 *
 * Needed by the native wrappers of providers whose `tool()` helpers take
 * Zod schemas (OpenAI Agents, LangChain, Vercel AI SDK). `zod` is an
 * optional peer dependency — when it is missing you get a clear
 * ProviderNotInstalledError naming it.
 */
export async function jsonSchemaToZod(
  schema: ToolParameterSchema,
  provider: string,
): Promise<unknown> {
  let z: any;
  try {
    z = await import("zod");
  } catch {
    throw new ProviderNotInstalledError(
      provider,
      "zod",
      "npm install zod",
    );
  }
  return zodObject(z, schema);
}

function zodObject(z: any, schema: ToolParameterSchema): unknown {
  const shape: Record<string, unknown> = {};
  for (const [key, prop] of Object.entries(schema.properties)) {
    const required = (schema.required ?? []).includes(key);
    shape[key] = zodProperty(z, prop, required);
  }
  return z.object(shape);
}

function zodProperty(z: any, prop: JsonSchemaProperty, required: boolean): unknown {
  let field: any;
  if (prop.enum !== undefined && prop.enum.every((v) => typeof v === "string")) {
    field = z.enum(prop.enum as [string, ...string[]]);
  } else {
    switch (prop.type) {
      case "string":
        field = z.string();
        break;
      case "number":
        field = z.number();
        break;
      case "integer":
        field = z.number().int();
        break;
      case "boolean":
        field = z.boolean();
        break;
      case "array":
        field = prop.items ? z.array(zodProperty(z, prop.items, true)) : z.array(z.unknown());
        break;
      case "object": {
        const nested: Record<string, unknown> = {};
        for (const [key, sub] of Object.entries(prop.properties ?? {})) {
          nested[key] = zodProperty(z, sub, (prop.required ?? []).includes(key));
        }
        field = z.object(nested);
        break;
      }
      default:
        field = z.unknown();
    }
  }
  if (prop.description) field = field.describe(prop.description);
  if (prop.default !== undefined) field = field.default(prop.default);
  if (!required) field = field.optional();
  return field;
}
