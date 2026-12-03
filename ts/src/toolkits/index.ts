import { ToolkitNotFoundError } from "../errors.js";
import type { Tool } from "../tool.js";
import { hackernewsToolkit } from "./hackernews.js";
import { jsonplaceholderToolkit } from "./jsonplaceholder.js";

/** A toolkit is a named bundle of tools. */
export interface Toolkit {
  name: string;
  description: string;
  version: string;
  tools: Tool[];
}

/** Toolkits shipped with the SDK. */
export const builtinToolkits: Toolkit[] = [hackernewsToolkit, jsonplaceholderToolkit];

const registry = new Map<string, Toolkit>();
for (const toolkit of builtinToolkits) {
  registry.set(toolkit.name, toolkit);
}

/**
 * Register a custom toolkit so `client.toolkit(name)` and search can find it.
 * See `docs/custom-toolkit.md`.
 */
export function registerToolkit(toolkit: Toolkit): void {
  registry.set(toolkit.name, toolkit);
}

/** Look up a toolkit by name. Throws ToolkitNotFoundError when unknown. */
export function getToolkit(name: string): Toolkit {
  const toolkit = registry.get(name);
  if (!toolkit) {
    throw new ToolkitNotFoundError(name, [...registry.keys()]);
  }
  return toolkit;
}

/** Names of all registered toolkits. */
export function listToolkitNames(): string[] {
  return [...registry.keys()];
}

/** Every tool from every registered toolkit. */
export function allTools(): Tool[] {
  return [...registry.values()].flatMap((t) => t.tools);
}
