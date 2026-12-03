/**
 * Ambient declarations for optional peer dependencies.
 *
 * Provider SDKs are optional: adapters load them with dynamic import() at
 * runtime and throw a clear ProviderNotInstalledError when they are absent.
 * These declarations keep `tsc` happy without installing the packages.
 * They are intentionally `any` — the SDK never relies on provider types.
 */
declare module "@openai/agents";
declare module "@langchain/core/tools";
declare module "llamaindex";
declare module "ai";
declare module "zod";
