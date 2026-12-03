import {
  assertCredentials,
  type CredentialStore,
  InMemoryCredentialStore,
} from "./auth.js";
import { ToolNotFoundError } from "./errors.js";
import { Session } from "./session.js";
import type { Tool } from "./tool.js";
import { allTools, getToolkit, listToolkitNames, type Toolkit } from "./toolkits/index.js";
import type { ConnectedAccount } from "./types.js";

export interface ClientOptions {
  /**
   * API key for a hosted AgentTools backend. Optional: the built-in public
   * toolkits work without one. Falls back to the `AGENT_TOOLS_API_KEY`
   * environment variable when not passed here.
   */
  apiKey?: string;
  /** Base URL of a hosted backend, if you run one. Defaults to local mode. */
  baseUrl?: string;
  /** Fetch implementation. Defaults to global fetch; inject a stub in tests. */
  fetch?: typeof fetch;
  /** Credential store. Defaults to an in-memory store. */
  credentialStore?: CredentialStore;
}

/**
 * The AgentTools client — one client, one way to get tools.
 *
 * ```ts
 * import { Client } from "agenttools";
 *
 * const client = new Client({ apiKey: process.env.AGENT_TOOLS_API_KEY });
 * const session = client.session("user_123");
 * const tools = await session.tools({ toolkit: "hackernews" });
 * ```
 */
export class Client {
  readonly apiKey?: string;
  readonly baseUrl?: string;
  readonly fetchImpl: typeof fetch;
  credentialStore: CredentialStore;

  /** Namespace mirroring Composio-style `client.sessions.create(userId)`. */
  readonly sessions: {
    create: (userId: string) => Session;
  };

  private readonly sessionCache = new Map<string, Session>();

  constructor(options: ClientOptions = {}) {
    this.apiKey =
      options.apiKey ?? process.env.AGENT_TOOLS_API_KEY ?? undefined;
    this.baseUrl = options.baseUrl;
    this.fetchImpl =
      options.fetch ??
      globalThis.fetch ??
      (() => {
        throw new Error(
          "No fetch implementation available. Use Node 18+ or pass Client({ fetch }).",
        );
      });
    this.credentialStore = options.credentialStore ?? new InMemoryCredentialStore();
    this.sessions = { create: (userId: string) => this.session(userId) };
  }

  /** True when an API key was provided (directly or via env). */
  get hasApiKey(): boolean {
    return this.apiKey !== undefined && this.apiKey.length > 0;
  }

  /** Swap the credential store (e.g. for an encrypted DB in production). */
  setCredentialStore(store: CredentialStore): void {
    this.credentialStore = store;
  }

  /**
   * Get (or create) the session for a user. The same userId returns the same
   * session, so connected accounts persist across calls.
   */
  session(userId: string): Session {
    if (!userId || typeof userId !== "string") {
      throw new Error("session(userId) requires a non-empty user ID string.");
    }
    let session = this.sessionCache.get(userId);
    if (!session) {
      session = new Session(this, userId);
      this.sessionCache.set(userId, session);
    }
    return session;
  }

  /** Look up a toolkit by name. Throws ToolkitNotFoundError when unknown. */
  toolkit(name: string): Toolkit {
    return getToolkit(name);
  }

  /** Names of all installed toolkits. */
  listToolkits(): string[] {
    return listToolkitNames();
  }

  /** All tools, optionally limited to one toolkit. */
  async tools(opts: { toolkit?: string; userId?: string } = {}): Promise<Tool[]> {
    if (opts.toolkit) {
      return [...getToolkit(opts.toolkit).tools];
    }
    return allTools();
  }

  /**
   * Search tools by keyword across tool names, descriptions, and toolkits.
   * Returns best matches first (name matches rank above description matches).
   */
  async searchTools(query: string, opts: { limit?: number } = {}): Promise<Tool[]> {
    const normalize = (s: string) => s.toLowerCase().replace(/[-_]/g, " ");
    const q = normalize(query.trim());
    if (!q) return [];
    const limit = opts.limit ?? 10;
    const scored = allTools()
      .map((tool) => {
        const name = normalize(`${tool.toolkit} ${tool.slug} ${tool.name}`);
        const desc = normalize(tool.description);
        const score = name.includes(q) ? 2 : desc.includes(q) ? 1 : 0;
        return { tool, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((entry) => entry.tool);
  }

  /** Execute a tool by slug, optionally as a specific user. */
  async execute(
    toolSlug: string,
    args: Record<string, unknown> = {},
    opts: { userId?: string } = {},
  ): Promise<unknown> {
    const tool = allTools().find((t) => t.slug === toolSlug);
    if (!tool) {
      throw new ToolNotFoundError(toolSlug, allTools().map((t) => t.slug));
    }
    const credentials = opts.userId
      ? await this.credentialStore.get(opts.userId, tool.toolkit)
      : undefined;
    return tool.execute(args, {
      userId: opts.userId,
      credentials,
      fetch: this.fetchImpl,
    });
  }

  /** Connect a third-party account for a user (see Session.connectAccount). */
  async connectAccount(
    userId: string,
    toolkit: string,
    credentials: Record<string, unknown>,
  ): Promise<ConnectedAccount> {
    getToolkit(toolkit);
    assertCredentials(toolkit, credentials);
    await this.credentialStore.set(userId, toolkit, credentials);
    return { toolkit, userId, credentials, connectedAt: new Date() };
  }
}
