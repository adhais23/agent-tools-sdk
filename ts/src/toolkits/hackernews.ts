import { ToolExecutionError } from "../errors.js";
import { defineTool, type Tool } from "../tool.js";
import type { ToolContext } from "../types.js";

const HN_API = "https://hn.algolia.com/api/v1";

/** Small helper: GET JSON, with a clean error when the API is unhappy. */
async function getJson(
  ctx: ToolContext,
  path: string,
  toolSlug: string,
): Promise<unknown> {
  let res: Response;
  try {
    res = await ctx.fetch(`${HN_API}${path}`, {
      headers: { Accept: "application/json" },
      signal: ctx.signal,
    });
  } catch (err) {
    throw new ToolExecutionError(
      toolSlug,
      `could not reach the Hacker News API (${err instanceof Error ? err.message : String(err)}). Check your network connection.`,
      err,
    );
  }
  if (!res.ok) {
    throw new ToolExecutionError(
      toolSlug,
      `Hacker News API returned HTTP ${res.status} for ${path}.`,
    );
  }
  return res.json() as Promise<unknown>;
}

interface HnHit {
  objectID: string;
  title?: string;
  url?: string;
  author?: string;
  points?: number;
  num_comments?: number;
  created_at?: string;
  _tags?: string[];
}

function simplifyHit(hit: HnHit): Record<string, unknown> {
  return {
    id: hit.objectID,
    title: hit.title ?? null,
    url: hit.url ?? null,
    author: hit.author ?? null,
    points: hit.points ?? 0,
    num_comments: hit.num_comments ?? 0,
    created_at: hit.created_at ?? null,
  };
}

/** Search Hacker News stories, comments, or everything. */
export const hackernewsSearch: Tool = defineTool({
  slug: "hackernews_search",
  name: "Search Hacker News",
  description:
    "Search Hacker News for stories matching a query. Returns matching stories with title, URL, author, points and comment count.",
  toolkit: "hackernews",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Search terms, e.g. 'AI agents'" },
      tags: {
        type: "string",
        description: "Algolia tags filter: 'story', 'comment', 'ask_hn', 'show_hn'. Default 'story'.",
        default: "story",
      },
      hitsPerPage: {
        type: "integer",
        description: "How many results to return (1-50). Default 5.",
        default: 5,
      },
      page: { type: "integer", description: "Result page, 0-based. Default 0.", default: 0 },
    },
    required: ["query"],
    additionalProperties: false,
  },
  async execute(args, ctx) {
    const query = String(args.query);
    const tags = String(args.tags ?? "story");
    const hitsPerPage = Math.min(Math.max(Number(args.hitsPerPage ?? 5), 1), 50);
    const page = Math.max(Number(args.page ?? 0), 0);
    const path =
      `/search?query=${encodeURIComponent(query)}` +
      `&tags=${encodeURIComponent(tags)}` +
      `&hitsPerPage=${hitsPerPage}&page=${page}`;
    const data = (await getJson(ctx, path, "hackernews_search")) as {
      hits?: HnHit[];
      nbHits?: number;
    };
    return {
      query,
      totalHits: data.nbHits ?? 0,
      results: (data.hits ?? []).map(simplifyHit),
    };
  },
});

/** The current Hacker News front page. */
export const hackernewsTopStories: Tool = defineTool({
  slug: "hackernews_top_stories",
  name: "Hacker News top stories",
  description:
    "Get the current Hacker News front-page stories, ranked as readers see them right now.",
  toolkit: "hackernews",
  parameters: {
    type: "object",
    properties: {
      hitsPerPage: {
        type: "integer",
        description: "How many stories to return (1-50). Default 10.",
        default: 10,
      },
    },
    required: [],
    additionalProperties: false,
  },
  async execute(args, ctx) {
    const hitsPerPage = Math.min(Math.max(Number(args.hitsPerPage ?? 10), 1), 50);
    const data = (await getJson(
      ctx,
      `/search?tags=front_page&hitsPerPage=${hitsPerPage}`,
      "hackernews_top_stories",
    )) as { hits?: HnHit[] };
    return { results: (data.hits ?? []).map(simplifyHit) };
  },
});

/** Fetch one HN item (story, comment, ...) with its top-level replies. */
export const hackernewsGetItem: Tool = defineTool({
  slug: "hackernews_get_item",
  name: "Get Hacker News item",
  description:
    "Get a single Hacker News item by ID — a story with its top comments, or a single comment with its replies.",
  toolkit: "hackernews",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string", description: "The item ID (objectID from search results)." },
    },
    required: ["id"],
    additionalProperties: false,
  },
  async execute(args, ctx) {
    const id = String(args.id);
    const data = (await getJson(ctx, `/items/${encodeURIComponent(id)}`, "hackernews_get_item")) as {
      id?: number;
      title?: string;
      text?: string;
      url?: string;
      author?: string;
      points?: number;
      children?: Array<{ id: number; author?: string; text?: string; children?: unknown[] }>;
    };
    return {
      id: data.id ?? id,
      title: data.title ?? null,
      text: data.text ?? null,
      url: data.url ?? null,
      author: data.author ?? null,
      points: data.points ?? 0,
      topComments: (data.children ?? []).slice(0, 5).map((c) => ({
        id: c.id,
        author: c.author ?? null,
        text: (c.text ?? "").replace(/<[^>]+>/g, "").slice(0, 500),
        replies: Array.isArray(c.children) ? c.children.length : 0,
      })),
    };
  },
});

/** The Hacker News toolkit: live public data, no API key needed. */
export const hackernewsToolkit = {
  name: "hackernews",
  description:
    "Hacker News via the public Algolia API — search stories, read the front page, and fetch items with comments. No key required.",
  version: "1.0.0",
  tools: [hackernewsSearch, hackernewsTopStories, hackernewsGetItem],
};
