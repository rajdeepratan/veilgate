/**
 * veilgate — hybrid regex + Jev (TypeSafe System One) PII/DLP redaction engine.
 *
 * Pure decide + transform: `redact()` detects PII/secrets, replaces redactable spans with typed
 * placeholders, and returns per-span decisions. It calls Jev (never in mock mode) but never
 * contacts a destination LLM and never throws a 403. Re-hydrate the model's response with
 * `rehydrate()`.
 */
export const VERSION = "0.1.0";

export { redact } from "./redact.js";
export { rehydrate, Vault } from "./vault/index.js";
export { chunk, inferFormat } from "./chunker/index.js";
export type { ChunkResult, Replacements } from "./chunker/index.js";
export { scanText, luhnValid } from "./regex/index.js";
export type { RegexMatch } from "./regex/index.js";
export { estimateTokens, batchSpans } from "./jev/tokens.js";
export { evaluateSpans, DEFAULT_JEV_CONFIG } from "./jev/adapter.js";
export type {
  JevClient,
  JevQuestion,
  JevRequest,
  JevResponse,
  EvaluateParams,
  EvaluateOutput,
} from "./jev/adapter.js";
export { evaluate } from "./policy/engine.js";
export type { PolicyDecision } from "./policy/engine.js";
export { DEFAULT_POLICY } from "./policy/presets.js";

export type {
  Action,
  ChatMessage,
  Decision,
  DetectorName,
  DetectorResult,
  JevConfig,
  Mode,
  Op,
  Payload,
  PayloadFormat,
  Policy,
  PolicyRule,
  RedactOptions,
  RedactResult,
  RedactStats,
  Span,
} from "./types.js";
export { ACTION_PRIORITY } from "./types.js";
