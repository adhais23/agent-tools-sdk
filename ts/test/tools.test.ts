import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "../src/client.js";
import {
  ToolExecutionError,
  ToolNotFoundError,
  ValidationError,
} from "../src/errors.js";
import { defineTool } from "../src/tool.js";
import {
  hnItemResponse,
  hnSearchResponse,
  jsonPlaceholderPosts,
  stubFetch,
  stubFetchStatus,
  stubFetchThrows,
} from "./helpers.js";

describe("Tool execution (Hacker News, mocked fetch)", () => {
  it("search simplifies Algolia hits", async () => {
    const fetch = stubFetch((url) => {
      assert.match(url, /hn\.algolia\.com\/api\/v1\/search/);
      assert.match(url, /query=AI%20agents/);
      return hnSearchResponse;
    });
    const client = new Client({ fetch });
    const result = (await client.execute("hackernews_search", {
      query: "AI agents",
    })) as { totalHits: number; results: Array<Record<string, unknown>> };
    assert.equal(result.totalHits, 2);
    assert.equal(result.results[0]?.title, "AI agents are taking over");
    assert.equal(result.results[0]?.points, 123);
    assert.equal(result.results[0]?.id, "123");
  });

  it("top stories hits the front_page tag", async () => {
    const seen: string[] = [];
    const fetch = stubFetch((url) => {
      seen.push(url);
      return { hits: hnSearchResponse.hits.slice(0, 1) };
    });
    const client = new Client({ fetch });
    const result = (await client.execute("hackernews_top_stories", {
      hitsPerPage: 1,
    })) as { results: unknown[] };
    assert.match(seen[0] ?? "", /tags=front_page/);
    assert.equal(result.results.length, 1);
  });

  it("get_item strips HTML from comments", async () => {
    const fetch = stubFetch((url) => {
      assert.match(url, /\/items\/123$/);
      return hnItemResponse;
    });
    const client = new Client({ fetch });
    const result = (await client.execute("hackernews_get_item", { id: "123" })) as {
      title: string;
      topComments: Array<{ text: string }>;
    };
    assert.equal(result.title, "AI agents are taking over");
    assert.equal(result.topComments[0]?.text, "Great post!");
  });
});

describe("Tool execution (JSONPlaceholder, mocked fetch)", () => {
  it("list_posts slices to the limit", async () => {
    const fetch = stubFetch(() => jsonPlaceholderPosts);
    const client = new Client({ fetch });
    const result = (await client.execute("jsonplaceholder_list_posts", {
      limit: 2,
    })) as unknown[];
    assert.equal(result.length, 2);
  });

  it("create_post sends a POST with the body", async () => {
    let seenInit: RequestInit | undefined;
    const fetch = stubFetch((_url, init) => {
      seenInit = init;
      return { id: 101, title: "hi", body: "there", userId: 1 };
    });
    const client = new Client({ fetch });
    const result = (await client.execute("jsonplaceholder_create_post", {
      title: "hi",
      body: "there",
      userId: 1,
    })) as { id: number };
    assert.equal(seenInit?.method, "POST");
    assert.equal(result.id, 101);
  });
});

describe("Validation", () => {
  it("missing required argument raises ValidationError naming the argument", async () => {
    const client = new Client({ fetch: stubFetch(() => ({})) });
    await assert.rejects(
      client.execute("hackernews_search", {}),
      (err: unknown) =>
        err instanceof ValidationError &&
        err.code === "VALIDATION_ERROR" &&
        /"query" is required/.test(err.message),
    );
  });

  it("wrong argument type raises ValidationError", async () => {
    const client = new Client({ fetch: stubFetch(() => ({})) });
    await assert.rejects(
      client.execute("hackernews_search", { query: 42 }),
      (err: unknown) =>
        err instanceof ValidationError && /must be a string/.test(err.message),
    );
  });

  it("non-integer where an integer is required raises ValidationError", async () => {
    const client = new Client({ fetch: stubFetch(() => ({})) });
    await assert.rejects(
      client.execute("hackernews_search", { query: "x", hitsPerPage: 2.5 }),
      (err: unknown) =>
        err instanceof ValidationError && /must be an integer/.test(err.message),
    );
  });

  it("defineTool validates enum values", async () => {
    const tool = defineTool({
      slug: "echo",
      name: "Echo",
      description: "Echoes back a choice.",
      toolkit: "test",
      parameters: {
        type: "object",
        properties: {
          choice: { type: "string", enum: ["a", "b"] },
        },
        required: ["choice"],
      },
      execute: async (args) => args.choice,
    });
    assert.equal(await tool.execute({ choice: "a" }), "a");
    await assert.rejects(
      tool.execute({ choice: "c" }),
      (err: unknown) =>
        err instanceof ValidationError && /must be one of/.test(err.message),
    );
  });
});

describe("Error paths", () => {
  it("unknown tool raises ToolNotFoundError listing available tools", async () => {
    const client = new Client({ fetch: stubFetch(() => ({})) });
    await assert.rejects(
      client.execute("no_such_tool", {}),
      (err: unknown) =>
        err instanceof ToolNotFoundError &&
        err.code === "TOOL_NOT_FOUND" &&
        /hackernews_search/.test(err.message),
    );
  });

  it("HTTP 500 from the API raises ToolExecutionError", async () => {
    const client = new Client({ fetch: stubFetchStatus(500) });
    await assert.rejects(
      client.execute("hackernews_search", { query: "x" }),
      (err: unknown) =>
        err instanceof ToolExecutionError &&
        err.code === "TOOL_EXECUTION_ERROR" &&
        /HTTP 500/.test(err.message),
    );
  });

  it("a network failure raises ToolExecutionError with a helpful message", async () => {
    const client = new Client({ fetch: stubFetchThrows() });
    await assert.rejects(
      client.execute("hackernews_search", { query: "x" }),
      (err: unknown) =>
        err instanceof ToolExecutionError && /could not reach/.test(err.message),
    );
  });

  it("session.execute passes the user's credentials to the tool", async () => {
    let seenCredentials: Record<string, unknown> | undefined;
    const tool = defineTool({
      slug: "whoami",
      name: "Who am I",
      description: "Returns the credentials it was given.",
      toolkit: "hackernews",
      parameters: { type: "object", properties: {}, required: [] },
      execute: async (_args, ctx) => {
        seenCredentials = ctx.credentials;
        return { userId: ctx.userId };
      },
    });
    const client = new Client();
    // Register the probe tool on the hackernews toolkit for this test.
    client.toolkit("hackernews").tools.push(tool);
    try {
      const session = client.session("user_7");
      await session.connectAccount("hackernews", { accessToken: "tok-1" });
      const result = (await session.execute("whoami")) as { userId?: string };
      assert.equal(result.userId, "user_7");
      assert.equal(seenCredentials?.accessToken, "tok-1");
    } finally {
      client.toolkit("hackernews").tools.pop();
    }
  });
});
