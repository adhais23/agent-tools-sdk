/**
 * Shared test helpers: stub fetch implementations (no network in tests).
 */

/** A fetch stub that answers with JSON built by `handler(url, init)`. */
export function stubFetch(
  handler: (url: string, init?: RequestInit) => unknown,
): typeof fetch {
  return (async (input: any, init?: any) => {
    const data = await handler(String(input), init);
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
}

/** A fetch stub that always answers with an HTTP error status. */
export function stubFetchStatus(status: number): typeof fetch {
  return (async () => new Response("boom", { status })) as typeof fetch;
}

/** A fetch stub that always throws (network down). */
export function stubFetchThrows(message = "network down"): typeof fetch {
  return (async () => {
    throw new Error(message);
  }) as typeof fetch;
}

/** Canned Algolia search response used across tool tests. */
export const hnSearchResponse = {
  hits: [
    {
      objectID: "123",
      title: "AI agents are taking over",
      url: "https://example.com/agents",
      author: "pg",
      points: 123,
      num_comments: 45,
      created_at: "2026-12-04T00:00:00.000Z",
    },
    {
      objectID: "124",
      title: "Show HN: My agent framework",
      url: "https://example.com/show",
      author: "alice",
      points: 42,
      num_comments: 7,
      created_at: "2026-12-04T01:00:00.000Z",
    },
  ],
  nbHits: 2,
};

/** Canned Algolia item response (story with comments). */
export const hnItemResponse = {
  id: 123,
  title: "AI agents are taking over",
  text: null,
  url: "https://example.com/agents",
  author: "pg",
  points: 123,
  children: [
    { id: 1, author: "bob", text: "<p>Great post!</p>", children: [{ id: 2 }] },
    { id: 3, author: "carol", text: "I disagree.", children: [] },
  ],
};

/** Canned JSONPlaceholder posts response. */
export const jsonPlaceholderPosts = [
  { userId: 1, id: 1, title: "post one", body: "body one" },
  { userId: 1, id: 2, title: "post two", body: "body two" },
  { userId: 2, id: 3, title: "post three", body: "body three" },
];
