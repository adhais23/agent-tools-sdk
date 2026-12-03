import { AuthenticationError } from "./errors.js";
import type { ConnectedAccount } from "./types.js";

/**
 * Authentication handling.
 *
 * AgentTools is honest about what it is: a client-side framework, not a
 * hosted 1000-app backend. For public toolkits (Hacker News, JSONPlaceholder)
 * no credentials are needed at all. For apps that need OAuth (Gmail, GitHub,
 * Slack, ...), the *developer* connects their users' accounts and hands the
 * resulting tokens to the SDK — the SDK stores them, scopes them per user,
 * and passes them to tool executors. It never phones home with them.
 *
 * The default store keeps credentials in memory only. For production, plug
 * in your own store (encrypted DB, vault, ...) with `client.setCredentialStore()`.
 */

/** Minimal store interface a production credential store must implement. */
export interface CredentialStore {
  get(userId: string, toolkit: string): Promise<Record<string, unknown> | undefined>;
  set(
    userId: string,
    toolkit: string,
    credentials: Record<string, unknown>,
  ): Promise<void>;
  delete(userId: string, toolkit: string): Promise<void>;
  list(userId: string): Promise<ConnectedAccount[]>;
}

/** In-memory store. Fine for demos and tests; do not use in production. */
export class InMemoryCredentialStore implements CredentialStore {
  private readonly accounts = new Map<string, ConnectedAccount>();

  private key(userId: string, toolkit: string): string {
    return `${userId}::${toolkit}`;
  }

  async get(userId: string, toolkit: string): Promise<Record<string, unknown> | undefined> {
    return this.accounts.get(this.key(userId, toolkit))?.credentials;
  }

  async set(
    userId: string,
    toolkit: string,
    credentials: Record<string, unknown>,
  ): Promise<void> {
    this.accounts.set(this.key(userId, toolkit), {
      toolkit,
      userId,
      credentials,
      connectedAt: new Date(),
    });
  }

  async delete(userId: string, toolkit: string): Promise<void> {
    this.accounts.delete(this.key(userId, toolkit));
  }

  async list(userId: string): Promise<ConnectedAccount[]> {
    return [...this.accounts.values()].filter((a) => a.userId === userId);
  }
}

/** Validate the shape of credentials a developer hands us. */
export function assertCredentials(
  toolkit: string,
  credentials: unknown,
): asserts credentials is Record<string, unknown> {
  if (
    typeof credentials !== "object" ||
    credentials === null ||
    Array.isArray(credentials) ||
    Object.keys(credentials).length === 0
  ) {
    throw new AuthenticationError(
      `Cannot connect "${toolkit}": credentials must be a non-empty object, e.g. ` +
        `{ accessToken: "..." } or { apiKey: "..." }. ` +
        `AgentTools does not run OAuth for you — complete the provider's OAuth flow in your app, then pass the resulting tokens here.`,
    );
  }
}
