/**
 * veilgate-ai-sdk — a Vercel AI SDK middleware that redacts PII/secrets from prompts
 * with veilgate and re-hydrates the model's response.
 *
 * ```ts
 * import { wrapLanguageModel } from "ai";
 * import { createRedactionMiddleware } from "veilgate-ai-sdk";
 * const safe = wrapLanguageModel({ model, middleware: createRedactionMiddleware() });
 * ```
 *
 * Non-streaming (`wrapGenerate`) only; streaming is a later cycle.
 */
export const VERSION = "0.1.0";

export { createRedactionMiddleware, RedactionBlockedError } from "./middleware.js";
export type { RedactionMiddlewareOptions } from "./middleware.js";
export { redactPrompt } from "./prompt.js";
export type { RedactPromptResult } from "./prompt.js";
