import { ToolExecutionError, ValidationError } from "./errors.js";
import type {
  JsonSchemaProperty,
  ToolContext,
  ToolDefinition,
  ToolExecutor,
  ToolParameterSchema,
} from "./types.js";

/**
 * A single callable tool.
 *
 * Created with {@link defineTool} (or by a toolkit). `execute()` validates
 * arguments against the JSON Schema first, then runs the executor. Tool
 * failures are wrapped in {@link ToolExecutionError}; bad arguments raise
 * {@link ValidationError} with a message that names the offending argument.
 */
export class Tool implements ToolDefinition {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly toolkit: string;
  readonly parameters: ToolParameterSchema;
  private readonly executor: ToolExecutor;

  constructor(def: ToolDefinition & { execute: ToolExecutor }) {
    this.slug = def.slug;
    this.name = def.name;
    this.description = def.description;
    this.toolkit = def.toolkit;
    this.parameters = def.parameters;
    this.executor = def.execute;
  }

  /** Run the tool. `ctx` is filled in by the Session/Client when omitted. */
  async execute(
    args: Record<string, unknown> = {},
    ctx: Partial<ToolContext> = {},
  ): Promise<unknown> {
    validateArgs(this.slug, args, this.parameters);
    const fullCtx: ToolContext = {
      fetch:
        ctx.fetch ??
        globalThis.fetch ??
        (() => {
          throw new ToolExecutionError(
            this.slug,
            "no fetch implementation available in this environment; pass one via Client({ fetch })",
          );
        }),
      userId: ctx.userId,
      credentials: ctx.credentials,
      signal: ctx.signal,
    };
    try {
      return await this.executor(args, fullCtx);
    } catch (err) {
      if (err instanceof ToolExecutionError || err instanceof ValidationError) {
        throw err;
      }
      throw new ToolExecutionError(
        this.slug,
        err instanceof Error ? err.message : String(err),
        err,
      );
    }
  }

  /** The serialisable description (no executor). */
  toJSON(): ToolDefinition {
    return {
      slug: this.slug,
      name: this.name,
      description: this.description,
      toolkit: this.toolkit,
      parameters: this.parameters,
    };
  }
}

/** Define a tool in one call. See `docs/custom-toolkit.md` for a guide. */
export function defineTool(def: ToolDefinition & { execute: ToolExecutor }): Tool {
  return new Tool(def);
}

/**
 * Validate `args` against a tool parameter schema.
 * Supports the subset of JSON Schema the SDK uses: required, type
 * (string/number/integer/boolean/array/object), enum, and nested objects.
 */
export function validateArgs(
  toolSlug: string,
  args: unknown,
  schema: ToolParameterSchema,
): asserts args is Record<string, unknown> {
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    throw new ValidationError(toolSlug, "arguments must be an object");
  }
  const obj = args as Record<string, unknown>;
  for (const required of schema.required ?? []) {
    if (obj[required] === undefined) {
      throw new ValidationError(toolSlug, `argument "${required}" is required`);
    }
  }
  for (const [key, propSchema] of Object.entries(schema.properties)) {
    const value = obj[key];
    if (value === undefined) continue;
    checkValue(toolSlug, `"${key}"`, value, propSchema);
  }
}

function checkValue(
  toolSlug: string,
  label: string,
  value: unknown,
  schema: JsonSchemaProperty,
): void {
  if (schema.enum !== undefined && !schema.enum.includes(value)) {
    throw new ValidationError(
      toolSlug,
      `argument ${label} must be one of ${schema.enum.map((v) => JSON.stringify(v)).join(", ")}`,
    );
  }
  switch (schema.type) {
    case "string":
      if (typeof value !== "string") {
        throw new ValidationError(toolSlug, `argument ${label} must be a string, got ${typeof value}`);
      }
      break;
    case "number":
      if (typeof value !== "number" || Number.isNaN(value)) {
        throw new ValidationError(toolSlug, `argument ${label} must be a number`);
      }
      break;
    case "integer":
      if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new ValidationError(toolSlug, `argument ${label} must be an integer`);
      }
      break;
    case "boolean":
      if (typeof value !== "boolean") {
        throw new ValidationError(toolSlug, `argument ${label} must be a boolean`);
      }
      break;
    case "array":
      if (!Array.isArray(value)) {
        throw new ValidationError(toolSlug, `argument ${label} must be an array`);
      }
      if (schema.items) {
        value.forEach((item, i) => checkValue(toolSlug, `${label}[${i}]`, item, schema.items!));
      }
      break;
    case "object": {
      if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new ValidationError(toolSlug, `argument ${label} must be an object`);
      }
      const nested = value as Record<string, unknown>;
      for (const required of schema.required ?? []) {
        if (nested[required] === undefined) {
          throw new ValidationError(toolSlug, `argument ${label}.${required} is required`);
        }
      }
      for (const [key, propSchema] of Object.entries(schema.properties ?? {})) {
        if (nested[key] !== undefined) {
          checkValue(toolSlug, `${label}.${key}`, nested[key], propSchema);
        }
      }
      break;
    }
  }
}
