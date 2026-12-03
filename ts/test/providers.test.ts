import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Client } from "../src/client.js";
import { AgentToolsError, ProviderNotInstalledError } from "../src/errors.js";
import {
  PROVIDER_NAMES,
  convertTools,
  toProviderNativeTools,
  toProviderTools,
} from "../src/providers/index.js";
import { toAnthropicSchema } from "../src/providers/anthropic.js";
import { toAutoGenSchema } from "../src/providers/autogen.js";
import { toGeminiSchema } from "../src/providers/gemini.js";
import { toOpenAIAgentsSchema } from "../src/providers/openai-agents.js";
import { hnSearchResponse, stubFetch } from "./helpers.js";

function hnTools() {
  const client = new Client();
  return client.toolkit("hackernews").tools;
}

/** True when a package specifier resolves in this environment. */
async function isPackageInstalled(specifier: string): Promise<boolean> {
  try {
    await import(specifier);
    return true;
  } catch {
    return false;
  }
}

describe("Provider registry", () => {
  it("knows all nine providers", () => {
    assert.deepEqual([...PROVIDER_NAMES].sort(), [
      "anthropic",
      "autogen",
      "crewai",
      "gemini",
      "langchain",
      "langgraph",
      "llamaindex",
      "openai-agents",
      "vercel",
    ]);
  });

  it("convertTools rejects unknown providers with a clear error", () => {
    assert.throws(
      () => convertTools(hnTools(), "nope"),
      (err: unknown) =>
        err instanceof AgentToolsError &&
        err.code === "UNKNOWN_PROVIDER" &&
        /Supported providers/.test(err.message),
    );
  });
});

describe("Schema conversion (pure, no SDK needed)", () => {
  it("OpenAI Agents: function definitions with parameters", () => {
    const defs = toOpenAIAgentsSchema(hnTools()) as Array<Record<string, unknown>>;
    assert.equal(defs.length, 3);
    assert.equal(defs[0]?.type, "function");
    assert.equal(defs[0]?.name, "hackernews_search");
    assert.equal(
      (defs[0]?.parameters as { required?: string[] }).required?.[0],
      "query",
    );
  });

  it("Anthropic: input_schema declarations", () => {
    const defs = toAnthropicSchema(hnTools()) as Array<Record<string, unknown>>;
    assert.equal(defs[0]?.name, "hackernews_search");
    assert.ok("input_schema" in (defs[0] ?? {}));
  });

  it("Gemini: uppercase OpenAPI types", () => {
    const defs = toGeminiSchema(hnTools()) as Array<Record<string, any>>;
    const params = defs[0]?.parameters;
    assert.equal(params.type, "OBJECT");
    assert.equal(params.properties.query.type, "STRING");
    assert.equal(params.properties.hitsPerPage.type, "INTEGER");
  });

  it("AutoGen: OpenAI-style function wrapper", () => {
    const defs = toAutoGenSchema(hnTools()) as Array<Record<string, any>>;
    assert.equal(defs[0]?.type, "function");
    assert.equal(defs[0]?.function.name, "hackernews_search");
  });

  it("convertTools works for every provider", () => {
    for (const provider of PROVIDER_NAMES) {
      const defs = convertTools(hnTools(), provider) as unknown[];
      assert.equal(defs.length, 3, `provider ${provider}`);
    }
  });
});

describe("Execute dispatcher", () => {
  it("routes a tool call to the right tool with live-shaped data", async () => {
    const fetch = stubFetch(() => hnSearchResponse);
    const client = new Client({ fetch });
    const tools = client.toolkit("hackernews").tools;
    const { execute } = toProviderTools(tools, "anthropic", { fetch });
    const result = (await execute("hackernews_search", { query: "agents" })) as {
      results: Array<{ title: string }>;
    };
    assert.equal(result.results[0]?.title, "AI agents are taking over");
  });

  it("dispatcher throws ToolNotFoundError for unknown names", async () => {
    const { execute } = toProviderTools(hnTools(), "anthropic");
    await assert.rejects(execute("nope"), /Tool "nope" not found/);
  });
});

describe("Native wrappers degrade cleanly when the SDK is missing", () => {
  const cases: Array<[string, RegExp]> = [
    ["openai-agents", /@openai\/agents/],
    ["langchain", /@langchain\/core/],
    ["langgraph", /@langchain\/core/],
    ["llamaindex", /llamaindex/],
    ["vercel", /"ai"/],
    ["crewai", /crewai/],
    ["autogen", /pyautogen/],
  ];

  for (const [provider, pattern] of cases) {
    it(`${provider}: ProviderNotInstalledError names the package`, async (t) => {
      if (provider === "openai-agents" && (await isPackageInstalled("@openai/agents"))) {
        // openai-agents is installed as a dev dependency for the native
        // smoke test (native-openai-agents.smoke.ts), which covers the
        // installed path. The degrade path can only be exercised when the
        // package is absent.
        t.skip("openai-agents is installed in this environment; see the native smoke test");
        return;
      }
      await assert.rejects(
        toProviderNativeTools(hnTools(), provider),
        (err: unknown) =>
          err instanceof ProviderNotInstalledError &&
          err.code === "PROVIDER_NOT_INSTALLED" &&
          pattern.test(err.message) &&
          /Install it with|pip install|npm install/.test(err.message),
      );
    });
  }

  it("anthropic and gemini native forms need no SDK", async () => {
    for (const provider of ["anthropic", "gemini"]) {
      const native = await toProviderNativeTools(hnTools(), provider);
      assert.equal(native.length, 3, provider);
    }
  });
});
