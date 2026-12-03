/**
 * Shared types for the AgentTools SDK.
 *
 * Tools are described with a small, dependency-free subset of JSON Schema.
 * Providers convert these descriptions into their own function-calling
 * format; nothing here depends on any provider SDK.
 */

/** A single JSON Schema property (subset used by tool definitions). */
export interface JsonSchemaProperty {
  type: "string" | "number" | "integer" | "boolean" | "array" | "object";
  description?: string;
  enum?: unknown[];
  default?: unknown;
  items?: JsonSchemaProperty;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
}

/** The parameter schema of a tool: always an object schema. */
export interface ToolParameterSchema {
  type: "object";
  properties: Record<string, JsonSchemaProperty>;
  required?: string[];
  additionalProperties?: boolean;
}

/** The static, serialisable description of a tool. */
export interface ToolDefinition {
  /** Unique slug, e.g. "hackernews_search". Used to call the tool. */
  slug: string;
  /** Short human-readable name. */
  name: string;
  /** What the tool does, in one or two sentences. Shown to the model. */
  description: string;
  /** Toolkit this tool belongs to, e.g. "hackernews". */
  toolkit: string;
  /** JSON Schema for the tool's arguments. */
  parameters: ToolParameterSchema;
}

/** Context handed to a tool's executor. */
export interface ToolContext {
  /** The user the tool is running for, if any. */
  userId?: string;
  /** Credentials for the tool's toolkit, if the user connected an account. */
  credentials?: Record<string, unknown>;
  /** Fetch implementation (defaults to global fetch). Inject a stub in tests. */
  fetch: typeof fetch;
  /** Abort signal, when the caller provides one. */
  signal?: AbortSignal;
}

export type ToolExecutor = (
  args: Record<string, unknown>,
  ctx: ToolContext,
) => Promise<unknown>;

/** A connected third-party account (OAuth token, API key, ...). */
export interface ConnectedAccount {
  toolkit: string;
  userId: string;
  /** Credentials the developer supplied. Stored in memory by default. */
  credentials: Record<string, unknown>;
  connectedAt: Date;
}
