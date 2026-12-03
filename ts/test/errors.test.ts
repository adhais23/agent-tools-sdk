import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  AgentToolsError,
  AuthenticationError,
  ConfigurationError,
  ProviderNotInstalledError,
  ToolExecutionError,
  ToolNotFoundError,
  ToolkitNotFoundError,
  ValidationError,
} from "../src/errors.js";

describe("Error taxonomy", () => {
  it("every error is an AgentToolsError with a stable code", () => {
    const cases: Array<[AgentToolsError, string]> = [
      [new AgentToolsError("x"), "AGENTTOOLS_ERROR"],
      [new ConfigurationError("x"), "CONFIGURATION_ERROR"],
      [new AuthenticationError("x"), "AUTHENTICATION_ERROR"],
      [new ToolkitNotFoundError("gmail", ["hackernews"]), "TOOLKIT_NOT_FOUND"],
      [new ToolNotFoundError("nope"), "TOOL_NOT_FOUND"],
      [new ToolExecutionError("t", "boom"), "TOOL_EXECUTION_ERROR"],
      [new ValidationError("t", "bad arg"), "VALIDATION_ERROR"],
      [
        new ProviderNotInstalledError("p", "pkg", "npm install pkg"),
        "PROVIDER_NOT_INSTALLED",
      ],
    ];
    for (const [err, code] of cases) {
      assert.ok(err instanceof AgentToolsError);
      assert.ok(err instanceof Error);
      assert.equal(err.code, code);
      assert.equal(err.name, err.constructor.name);
    }
  });

  it("ToolkitNotFoundError lists available toolkits and the next step", () => {
    const err = new ToolkitNotFoundError("gmail", ["hackernews", "jsonplaceholder"]);
    assert.match(err.message, /Toolkit "gmail" not found/);
    assert.match(err.message, /hackernews, jsonplaceholder/);
    assert.match(err.message, /listToolkits/);
    assert.deepEqual(err.available, ["hackernews", "jsonplaceholder"]);
  });

  it("ToolNotFoundError suggests discovery", () => {
    const err = new ToolNotFoundError("nope", ["a", "b"]);
    assert.match(err.message, /searchTools/);
    assert.equal(err.tool, "nope");
  });

  it("ToolExecutionError keeps the cause", () => {
    const cause = new Error("root cause");
    const err = new ToolExecutionError("t", "boom", cause);
    assert.equal(err.cause, cause);
    assert.match(err.message, /Tool "t" failed: boom/);
  });

  it("ProviderNotInstalledError names the package and the install command", () => {
    const err = new ProviderNotInstalledError(
      "openai-agents",
      "@openai/agents",
      "npm install @openai/agents zod",
    );
    assert.match(err.message, /@openai\/agents/);
    assert.match(err.message, /npm install @openai\/agents zod/);
    assert.equal(err.provider, "openai-agents");
    assert.equal(err.packageName, "@openai/agents");
    assert.equal(err.installHint, "npm install @openai/agents zod");
  });
});
