import { assertCredentials, type CredentialStore, InMemoryCredentialStore } from "./auth.js";
import { ToolNotFoundError } from "./errors.js";
import type { Tool } from "./tool.js";
import { allTools, getToolkit, listToolkitNames } from "./toolkits/index.js";
import type { ConnectedAccount } from "./types.js";
import type { Client } from "./client.js";

/**
 * A session scopes tools, accounts, and executions to one user.
 * Create one per user with `client.session(userId)` — the same userId always
 * returns the same session, so connected accounts persist across calls.
 */
export class Session {
  readonly id: string;
  readonly userId: string;
  private readonly client: Client;

  constructor(client: Client, userId: string) {
    this.client = client;
    this.userId = userId;
    this.id = `sess_${userId}`;
  }

  /** Tools available to this session, optionally limited to one toolkit. */
  async tools(opts: { toolkit?: string } = {}): Promise<Tool[]> {
    if (opts.toolkit) {
      return [...getToolkit(opts.toolkit).tools];
    }
    return allTools();
  }

  /** Search tools by keyword across names, descriptions, and toolkits. */
  async search(query: string, opts: { limit?: number } = {}): Promise<Tool[]> {
    return this.client.searchTools(query, opts);
  }

  /** Find one tool by slug, scoped to this session's toolkits. */
  async getTool(slug: string): Promise<Tool> {
    const tool = allTools().find((t) => t.slug === slug);
    if (!tool) {
      throw new ToolNotFoundError(slug, allTools().map((t) => t.slug));
    }
    return tool;
  }

  /** Execute a tool as this user, with this user's connected credentials. */
  async execute(toolSlug: string, args: Record<string, unknown> = {}): Promise<unknown> {
    const tool = await this.getTool(toolSlug);
    const credentials = await this.getCredentials(tool.toolkit);
    return tool.execute(args, {
      userId: this.userId,
      credentials,
      fetch: this.client.fetchImpl,
    });
  }

  /**
   * Connect a third-party account for this user.
   * Pass the tokens your app obtained from the provider's OAuth flow, e.g.
   * `session.connectAccount("gmail", { accessToken: "..." })`.
   */
  async connectAccount(
    toolkit: string,
    credentials: Record<string, unknown>,
  ): Promise<ConnectedAccount> {
    getToolkit(toolkit); // throws ToolkitNotFoundError for unknown toolkits
    assertCredentials(toolkit, credentials);
    await this.client.credentialStore.set(this.userId, toolkit, credentials);
    return {
      toolkit,
      userId: this.userId,
      credentials,
      connectedAt: new Date(),
    };
  }

  /** Remove a connected account. */
  async disconnectAccount(toolkit: string): Promise<void> {
    await this.client.credentialStore.delete(this.userId, toolkit);
  }

  /** Connected accounts for this user. */
  async connectedAccounts(): Promise<ConnectedAccount[]> {
    return this.client.credentialStore.list(this.userId);
  }

  /** Credentials for one toolkit, if this user connected it. */
  async getCredentials(toolkit: string): Promise<Record<string, unknown> | undefined> {
    return this.client.credentialStore.get(this.userId, toolkit);
  }

  /** All toolkit names available to this session. */
  listToolkits(): string[] {
    return listToolkitNames();
  }
}
