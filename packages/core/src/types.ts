/**
 * Shared types for the Veilgate core pipeline.
 *
 * The pipeline runs: chunk -> regex fast-path -> Jev evaluation -> policy -> vault,
 * and `redact()` composes them. `core` only ever decides and transforms; it never
 * calls a destination LLM and never throws a 403. REROUTE_LOCAL and BLOCK surface
 * as decisions/flags the caller acts on.
 */

/** What the policy engine decides should happen to a span. */
export type Action =
  | "ALLOW"
  | "REDACT_AND_FORWARD"
  | "REROUTE_LOCAL"
  | "BLOCK";

/**
 * Priority used to resolve overlapping policy bands: when several rules fire for a
 * span, the highest-priority action wins. BLOCK > REDACT_AND_FORWARD > REROUTE_LOCAL > ALLOW.
 */
export const ACTION_PRIORITY: Record<Action, number> = {
  ALLOW: 0,
  REROUTE_LOCAL: 1,
  REDACT_AND_FORWARD: 2,
  BLOCK: 3,
};

/** A single chat message (OpenAI-style). */
export interface ChatMessage {
  role: string;
  content: string;
  [key: string]: unknown;
}

/** Supported payload shapes. */
export type Payload = string | Record<string, unknown> | ChatMessage[];

/** How a payload is chunked into spans. */
export type PayloadFormat = "text" | "json" | "chat";

/** Evaluation mode. `mock` makes no network calls; `live` calls the Jev API. */
export type Mode = "mock" | "live";

/** A unit of text the pipeline reasons about and may redact. */
export interface Span {
  /** Stable id within one `chunk()` result, e.g. "s0". */
  id: string;
  /** The span's text. */
  text: string;
  /** Human-readable locator for debugging (e.g. "$.note", "[1].content"). */
  path: string;
}

/** The detectors Jev evaluates per span. */
export type DetectorName =
  | "direct_pii"
  | "contextual_quasi_identifier"
  | "credentials_or_secrets"
  | "regulated_health_or_financial"
  | "sensitivity_severity";

/**
 * Calibrated probabilities per detector, each in [0, 1]. The four Noul detectors are
 * probabilities; `sensitivity_severity` is a Score in the same range.
 */
export type DetectorResult = Record<DetectorName, number>;

/** Comparison operators available to a policy rule. */
export type Op = "gt" | "gte" | "lt" | "lte";

/** One policy rule: if `detector op threshold`, propose `action`. */
export interface PolicyRule {
  detector: DetectorName;
  op: Op;
  threshold: number;
  action: Action;
  /** Placeholder type used when this rule triggers a redaction (default "PII"). */
  placeholderType?: string;
}

/** A named set of rules evaluated per span. */
export interface Policy {
  name: string;
  rules: PolicyRule[];
}

/** A decision recorded for a span (a span may have several: regex matches + one Jev decision). */
export interface Decision {
  spanId: string;
  action: Action;
  via: "regex" | "jev";
  /** Present when `via === "jev"`. */
  detectors?: DetectorResult;
  /** The rule that set a Jev-driven action (absent for ALLOW and for regex matches). */
  matchedRule?: PolicyRule;
  /** The regex match type, when `via === "regex"`. */
  regexType?: string;
  /** The placeholder inserted, when this decision redacted something. */
  placeholder?: string;
}

/** The result of one `redact()` call. */
export interface RedactResult {
  /** The transformed payload, same shape as the input, with redactable spans replaced. */
  output: Payload;
  /** Every decision made, in pipeline order (regex matches first, then Jev per span). */
  decisions: Decision[];
  /** The reversible vault for re-hydrating the model's response. */
  vault: import("./vault/index.js").Vault;
  /** True if any span produced a BLOCK decision; the caller should refuse to forward. */
  blocked: boolean;
  stats: RedactStats;
}

/** Aggregate counters for one `redact()` call. */
export interface RedactStats {
  spans: number;
  regexRedactions: number;
  jevSpans: number;
  jevCalls: number;
  actions: Record<Action, number>;
}

/** Jev adapter configuration. Values are config, never hardcoded constants. */
export interface JevConfig {
  /** Model id. Pin a version in production; default is a pinned release. */
  model: string;
  /** API endpoint. Overridable for gateways (OpenRouter, Vercel AI Gateway). */
  baseUrl: string;
  /** API key; read from TYPESAFE_API_KEY in live mode when omitted. */
  apiKey?: string;
  /** Token budget per systemOne() call; batches split to stay under it. */
  maxTokensPerCall: number;
  /** Input price per million tokens, for cost estimation. */
  inputPricePerMTok: number;
}

/** Options for `redact()`. All optional; sensible mock-first defaults apply. */
export interface RedactOptions {
  policy?: Policy;
  mode?: Mode;
  format?: PayloadFormat;
  jev?: Partial<JevConfig>;
  /**
   * Inject a Jev client (live mode): a verified integration, or a test double. When omitted in
   * live mode, the built-in wrapper around `@typesafe-ai/sdk` is used.
   */
  client?: import("./jev/adapter.js").JevClient;
}
