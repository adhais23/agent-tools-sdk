/**
 * AgentTools — give your AI agents real tools without wiring every
 * integration by hand.
 *
 * ```ts
 * import { Client } from "agenttools";
 *
 * const client = new Client({ apiKey: process.env.AGENT_TOOLS_API_KEY });
 * const session = client.session("user_123");
 * const tools = await session.tools({ toolkit: "hackernews" });
 * ```
 *
 * Then hand the tools to your agent framework with a provider adapter:
 *
 * ```ts
 * import { convertTools } from "agenttools/providers";
 * const declarations = convertTools(tools, "anthropic");
 * ```
 */
export { Client, type ClientOptions } from "./client.js";
export { Session } from "./session.js";
export { Tool, defineTool, validateArgs } from "./tool.js";
export {
  AgentToolsError,
  AuthenticationError,
  ConfigurationError,
  ProviderNotInstalledError,
  ToolExecutionError,
  ToolNotFoundError,
  ToolkitNotFoundError,
  ValidationError,
} from "./errors.js";
export {
  assertCredentials,
  InMemoryCredentialStore,
  type CredentialStore,
} from "./auth.js";
export {
  allTools,
  builtinToolkits,
  getToolkit,
  listToolkitNames,
  registerToolkit,
  type Toolkit,
} from "./toolkits/index.js";
export {
  hackernewsToolkit,
  hackernewsSearch,
  hackernewsTopStories,
  hackernewsGetItem,
} from "./toolkits/hackernews.js";
export {
  jsonplaceholderToolkit,
  jsonplaceholderListPosts,
  jsonplaceholderGetPost,
  jsonplaceholderListUsers,
  jsonplaceholderCreatePost,
} from "./toolkits/jsonplaceholder.js";
export type {
  ConnectedAccount,
  JsonSchemaProperty,
  ToolContext,
  ToolDefinition,
  ToolExecutor,
  ToolParameterSchema,
} from "./types.js";
