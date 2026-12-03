/**
 * Typed errors for the AgentTools SDK.
 *
 * Every error thrown by the SDK is an `AgentToolsError` with a stable
 * machine-readable `code` and a human-readable `message` that says what
 * went wrong and what to do about it.
 */
export class AgentToolsError extends Error {
  /** Stable machine-readable code, e.g. "TOOLKIT_NOT_FOUND". */
  readonly code: string;
  /** The original error, when this error wraps another one. */
  readonly cause?: unknown;

  constructor(message: string, code = "AGENTTOOLS_ERROR", cause?: unknown) {
    super(message);
    this.name = "AgentToolsError";
    this.code = code;
    this.cause = cause;
  }
}

export class ConfigurationError extends AgentToolsError {
  constructor(message: string) {
    super(message, "CONFIGURATION_ERROR");
    this.name = "ConfigurationError";
  }
}

export class AuthenticationError extends AgentToolsError {
  constructor(message: string) {
    super(message, "AUTHENTICATION_ERROR");
    this.name = "AuthenticationError";
  }
}

export class ToolkitNotFoundError extends AgentToolsError {
  readonly toolkit: string;
  readonly available: string[];

  constructor(toolkit: string, available: string[]) {
    super(
      `Toolkit "${toolkit}" not found. Available toolkits: ${available.join(", ") || "(none)"}. ` +
        `Use client.listToolkits() to see what is installed, or register a custom toolkit with registerToolkit().`,
      "TOOLKIT_NOT_FOUND",
    );
    this.name = "ToolkitNotFoundError";
    this.toolkit = toolkit;
    this.available = available;
  }
}

export class ToolNotFoundError extends AgentToolsError {
  readonly tool: string;

  constructor(tool: string, available: string[] = []) {
    const hint = available.length
      ? ` Available tools: ${available.join(", ")}.`
      : "";
    super(
      `Tool "${tool}" not found.${hint} Use session.tools() or client.searchTools() to discover tools.`,
      "TOOL_NOT_FOUND",
    );
    this.name = "ToolNotFoundError";
    this.tool = tool;
  }
}

export class ToolExecutionError extends AgentToolsError {
  readonly tool: string;

  constructor(tool: string, message: string, cause?: unknown) {
    super(`Tool "${tool}" failed: ${message}`, "TOOL_EXECUTION_ERROR", cause);
    this.name = "ToolExecutionError";
    this.tool = tool;
  }
}

export class ValidationError extends AgentToolsError {
  readonly tool: string;

  constructor(tool: string, message: string) {
    super(`Invalid arguments for tool "${tool}": ${message}`, "VALIDATION_ERROR");
    this.name = "ValidationError";
    this.tool = tool;
  }
}

export class ProviderNotInstalledError extends AgentToolsError {
  readonly provider: string;
  readonly packageName: string;
  readonly installHint: string;

  constructor(provider: string, packageName: string, installHint: string) {
    super(
      `Provider "${provider}" needs the optional package "${packageName}", which is not installed. ` +
        `Install it with: ${installHint}. ` +
        `The portable function declarations from to${capitalize(provider)}Schema() work without it.`,
      "PROVIDER_NOT_INSTALLED",
    );
    this.name = "ProviderNotInstalledError";
    this.provider = provider;
    this.packageName = packageName;
    this.installHint = installHint;
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
