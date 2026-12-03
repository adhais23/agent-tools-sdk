import { ToolExecutionError } from "../errors.js";
import { defineTool, type Tool } from "../tool.js";
import type { ToolContext } from "../types.js";

/**
 * JSONPlaceholder toolkit — a public fake REST API for demos and tests.
 * https://jsonplaceholder.typicode.com — no key required. Writes are faked
 * by the API itself (it returns the object as if it were created).
 */
const API = "https://jsonplaceholder.typicode.com";

async function requestJson(
  ctx: ToolContext,
  path: string,
  toolSlug: string,
  init?: RequestInit,
): Promise<unknown> {
  let res: Response;
  try {
    res = await ctx.fetch(`${API}${path}`, {
      ...init,
      headers: { Accept: "application/json", "Content-Type": "application/json", ...(init?.headers ?? {}) },
      signal: ctx.signal,
    });
  } catch (err) {
    throw new ToolExecutionError(
      toolSlug,
      `could not reach JSONPlaceholder (${err instanceof Error ? err.message : String(err)}). Check your network connection.`,
      err,
    );
  }
  if (!res.ok) {
    throw new ToolExecutionError(toolSlug, `JSONPlaceholder returned HTTP ${res.status} for ${path}.`);
  }
  return res.json() as Promise<unknown>;
}

export const jsonplaceholderListPosts: Tool = defineTool({
  slug: "jsonplaceholder_list_posts",
  name: "List posts",
  description: "List fake blog posts, optionally filtered by user ID.",
  toolkit: "jsonplaceholder",
  parameters: {
    type: "object",
    properties: {
      userId: { type: "integer", description: "Only posts by this user ID." },
      limit: { type: "integer", description: "How many posts to return (1-100). Default 10.", default: 10 },
    },
    required: [],
    additionalProperties: false,
  },
  async execute(args, ctx) {
    const limit = Math.min(Math.max(Number(args.limit ?? 10), 1), 100);
    const query = args.userId !== undefined ? `?userId=${Number(args.userId)}` : "";
    const posts = (await requestJson(ctx, `/posts${query}`, "jsonplaceholder_list_posts")) as unknown[];
    return posts.slice(0, limit);
  },
});

export const jsonplaceholderGetPost: Tool = defineTool({
  slug: "jsonplaceholder_get_post",
  name: "Get post",
  description: "Get a single fake blog post by ID.",
  toolkit: "jsonplaceholder",
  parameters: {
    type: "object",
    properties: {
      id: { type: "integer", description: "The post ID (1-100)." },
    },
    required: ["id"],
    additionalProperties: false,
  },
  async execute(args, ctx) {
    return requestJson(ctx, `/posts/${Number(args.id)}`, "jsonplaceholder_get_post");
  },
});

export const jsonplaceholderListUsers: Tool = defineTool({
  slug: "jsonplaceholder_list_users",
  name: "List users",
  description: "List the fake users of the placeholder API.",
  toolkit: "jsonplaceholder",
  parameters: { type: "object", properties: {}, required: [], additionalProperties: false },
  async execute(_args, ctx) {
    return requestJson(ctx, "/users", "jsonplaceholder_list_users");
  },
});

export const jsonplaceholderCreatePost: Tool = defineTool({
  slug: "jsonplaceholder_create_post",
  name: "Create post",
  description:
    "Create a fake blog post. JSONPlaceholder fakes the write and returns the post with id 101 — useful for demonstrating a write tool without side effects.",
  toolkit: "jsonplaceholder",
  parameters: {
    type: "object",
    properties: {
      title: { type: "string", description: "Post title." },
      body: { type: "string", description: "Post body." },
      userId: { type: "integer", description: "Author user ID." },
    },
    required: ["title", "body", "userId"],
    additionalProperties: false,
  },
  async execute(args, ctx) {
    return requestJson(ctx, "/posts", "jsonplaceholder_create_post", {
      method: "POST",
      body: JSON.stringify({ title: args.title, body: args.body, userId: args.userId }),
    });
  },
});

export const jsonplaceholderToolkit = {
  name: "jsonplaceholder",
  description:
    "JSONPlaceholder — a public fake REST API for demos. Lists/gets/creates posts and users. No key required; writes are faked by the API.",
  version: "1.0.0",
  tools: [
    jsonplaceholderListPosts,
    jsonplaceholderGetPost,
    jsonplaceholderListUsers,
    jsonplaceholderCreatePost,
  ],
};
