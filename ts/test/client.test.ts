import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "../src/client.js";
import {
  AuthenticationError,
  ToolkitNotFoundError,
} from "../src/errors.js";
import { InMemoryCredentialStore } from "../src/auth.js";

describe("Client construction", () => {
  it("works without an API key (local mode)", () => {
    const client = new Client();
    assert.equal(client.hasApiKey, false);
    assert.equal(client.apiKey, undefined);
  });

  it("accepts an API key from options", () => {
    const client = new Client({ apiKey: "test-key" });
    assert.equal(client.hasApiKey, true);
    assert.equal(client.apiKey, "test-key");
  });

  it("reads AGENT_TOOLS_API_KEY from the environment", () => {
    process.env.AGENT_TOOLS_API_KEY = "env-key";
    try {
      const client = new Client();
      assert.equal(client.apiKey, "env-key");
    } finally {
      delete process.env.AGENT_TOOLS_API_KEY;
    }
  });

  it("an explicit key wins over the environment", () => {
    process.env.AGENT_TOOLS_API_KEY = "env-key";
    try {
      const client = new Client({ apiKey: "explicit" });
      assert.equal(client.apiKey, "explicit");
    } finally {
      delete process.env.AGENT_TOOLS_API_KEY;
    }
  });
});

describe("Sessions", () => {
  it("session(userId) returns a session bound to the user", () => {
    const client = new Client();
    const session = client.session("user_123");
    assert.equal(session.userId, "user_123");
    assert.equal(session.id, "sess_user_123");
  });

  it("the same userId returns the same session object", () => {
    const client = new Client();
    assert.equal(client.session("u1"), client.session("u1"));
    assert.notEqual(client.session("u1"), client.session("u2"));
  });

  it("sessions.create() mirrors session()", () => {
    const client = new Client();
    assert.equal(client.sessions.create("u9"), client.session("u9"));
  });

  it("rejects an empty user ID with a clear message", () => {
    const client = new Client();
    assert.throws(() => client.session(""), /non-empty user ID/);
  });
});

describe("Toolkit lookup", () => {
  it("lists the built-in toolkits", () => {
    const client = new Client();
    const names = client.listToolkits();
    assert.ok(names.includes("hackernews"));
    assert.ok(names.includes("jsonplaceholder"));
  });

  it("toolkit() returns the toolkit with its tools", () => {
    const client = new Client();
    const toolkit = client.toolkit("hackernews");
    assert.equal(toolkit.name, "hackernews");
    assert.equal(toolkit.tools.length, 3);
  });

  it("toolkit() throws a helpful ToolkitNotFoundError", () => {
    const client = new Client();
    assert.throws(
      () => client.toolkit("gmail"),
      (err: unknown) =>
        err instanceof ToolkitNotFoundError &&
        err.code === "TOOLKIT_NOT_FOUND" &&
        /hackernews/.test(err.message) &&
        /jsonplaceholder/.test(err.message),
    );
  });
});

describe("Tool search", () => {
  it("finds tools by name", async () => {
    const client = new Client();
    const tools = await client.searchTools("hackernews");
    assert.ok(tools.length >= 3);
    assert.ok(tools.every((t) => t.toolkit === "hackernews"));
  });

  it("finds tools by description keyword", async () => {
    const client = new Client();
    const tools = await client.searchTools("front page");
    assert.equal(tools[0]?.slug, "hackernews_top_stories");
  });

  it("returns [] for no match and for an empty query", async () => {
    const client = new Client();
    assert.deepEqual(await client.searchTools("zzz-no-such-tool"), []);
    assert.deepEqual(await client.searchTools("   "), []);
  });

  it("respects the limit option", async () => {
    const client = new Client();
    const tools = await client.searchTools("hackernews", { limit: 1 });
    assert.equal(tools.length, 1);
  });
});

describe("Connected accounts", () => {
  it("connectAccount stores credentials per user and toolkit", async () => {
    const client = new Client();
    const account = await client.connectAccount("user_1", "hackernews", {
      apiKey: "k",
    });
    assert.equal(account.toolkit, "hackernews");
    const session = client.session("user_1");
    const accounts = await session.connectedAccounts();
    assert.equal(accounts.length, 1);
    assert.equal(accounts[0]?.credentials.apiKey, "k");
    // Another user does not see it.
    assert.deepEqual(await client.session("user_2").connectedAccounts(), []);
  });

  it("connectAccount rejects empty credentials with a clear message", async () => {
    const client = new Client();
    await assert.rejects(
      client.connectAccount("user_1", "hackernews", {}),
      (err: unknown) =>
        err instanceof AuthenticationError && /non-empty object/.test(err.message),
    );
  });

  it("connectAccount rejects unknown toolkits", async () => {
    const client = new Client();
    await assert.rejects(
      client.connectAccount("user_1", "nope", { apiKey: "k" }),
      ToolkitNotFoundError,
    );
  });

  it("disconnectAccount removes the account", async () => {
    const client = new Client();
    const session = client.session("user_1");
    await session.connectAccount("hackernews", { apiKey: "k" });
    await session.disconnectAccount("hackernews");
    assert.deepEqual(await session.connectedAccounts(), []);
  });

  it("setCredentialStore swaps the store", async () => {
    const client = new Client();
    const store = new InMemoryCredentialStore();
    client.setCredentialStore(store);
    await client.session("u").connectAccount("hackernews", { apiKey: "k" });
    assert.equal(await store.get("u", "hackernews").then((c) => c?.apiKey), "k");
  });
});
