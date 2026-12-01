import type { DetectorName, DetectorResult, JevConfig, Mode, Span } from "../types.js";
import { BASELINE_PROBABILITY } from "./fixtures.js";
import { evaluateMock } from "./mock.js";
import { batchSpans } from "./tokens.js";

/** Pinned, overridable defaults. Model id and price are config, never hardcoded constants. */
export const DEFAULT_JEV_CONFIG: JevConfig = {
  // The SDK's always-valid default; pin a specific version via `jev: { model }` for reproducibility.
  model: "jev-latest",
  // The @typesafe-ai/sdk client takes the API root and appends its own endpoint path.
  baseUrl: "https://api.typesafe.ai",
  maxTokensPerCall: 6000,
  inputPricePerMTok: 0.042,
};

const DETECTORS: DetectorName[] = [
  "direct_pii",
  "contextual_quasi_identifier",
  "credentials_or_secrets",
  "regulated_health_or_financial",
  "sensitivity_severity",
];

/** One typed question about the shared state, targeted at a specific span. */
export interface JevQuestion {
  key: string;
  kind: "noul" | "score";
  prompt: string;
}

export interface JevRequest {
  model: string;
  state: string;
  questions: JevQuestion[];
}

export interface JevResponse {
  /** Map of question key -> probability/score in [0, 1]. */
  answers: Record<string, number>;
}

/**
 * The minimal client contract the adapter depends on. The offline tests and callers who
 * want a verified live integration can inject any object satisfying this shape; the built-in
 * live client wraps `@typesafe-ai/sdk`.
 */
export interface JevClient {
  systemOne(req: JevRequest): Promise<JevResponse>;
}

export interface EvaluateParams {
  spans: Span[];
  /** Full-document ambient context (sliding-window projection). */
  state: string;
  config: JevConfig;
  mode: Mode;
  /** Inject a client (tests, or a verified live integration). Omitted in live mode -> built-in wrapper. */
  client?: JevClient;
}

export interface EvaluateOutput {
  results: Map<string, DetectorResult>;
  calls: number;
}

/**
 * Evaluate spans against the Jev detectors. In `mock` mode no network call is made. In `live`
 * mode spans are batched under the token budget and sent to the client; any error fails
 * **closed** — affected spans are never downgraded to an ALLOW-shaped all-low result.
 */
export async function evaluateSpans(params: EvaluateParams): Promise<EvaluateOutput> {
  const { spans, state, config, mode } = params;
  const results = new Map<string, DetectorResult>();
  if (spans.length === 0) return { results, calls: 0 };

  const batches = batchSpans(spans, config.maxTokensPerCall, 0);

  if (mode === "mock") {
    let calls = 0;
    for (const batch of batches) {
      calls++;
      for (const span of batch) results.set(span.id, evaluateMock(span.text));
    }
    return { results, calls };
  }

  // Live mode.
  let client: JevClient;
  try {
    client = params.client ?? (await createLiveClient(config));
  } catch {
    for (const span of spans) results.set(span.id, failClosed());
    return { results, calls: 0 };
  }

  let calls = 0;
  for (const batch of batches) {
    calls++;
    try {
      const response = await client.systemOne({
        model: config.model,
        state,
        questions: buildQuestions(batch),
      });
      for (const span of batch) results.set(span.id, parseAnswers(span.id, response.answers));
    } catch {
      for (const span of batch) results.set(span.id, failClosed());
    }
  }
  return { results, calls };
}

function buildQuestions(batch: Span[]): JevQuestion[] {
  const questions: JevQuestion[] = [];
  for (const span of batch) {
    questions.push(
      { key: `${span.id}::direct_pii`, kind: "noul", prompt: `Does this span contain direct PII (names, addresses, government IDs)? Span: "${span.text}"` },
      { key: `${span.id}::contextual_quasi_identifier`, kind: "noul", prompt: `Does this span contain contextual quasi-identifiers that could re-identify a person? Span: "${span.text}"` },
      { key: `${span.id}::credentials_or_secrets`, kind: "noul", prompt: `Does this span contain credentials or secrets (keys, tokens, passwords)? Span: "${span.text}"` },
      { key: `${span.id}::regulated_health_or_financial`, kind: "noul", prompt: `Does this span contain regulated health or financial data (HIPAA/PCI)? Span: "${span.text}"` },
      { key: `${span.id}::sensitivity_severity`, kind: "score", prompt: `Rate the overall sensitivity of this span from 0 to 1. Span: "${span.text}"` },
    );
  }
  return questions;
}

function parseAnswers(spanId: string, answers: Record<string, number>): DetectorResult {
  const out = {} as DetectorResult;
  for (const detector of DETECTORS) {
    const value = answers[`${spanId}::${detector}`];
    out[detector] = typeof value === "number" ? value : BASELINE_PROBABILITY;
  }
  return out;
}

/** Fail-closed result: forces at least a REROUTE_LOCAL, never an ALLOW. */
function failClosed(): DetectorResult {
  return {
    direct_pii: BASELINE_PROBABILITY,
    contextual_quasi_identifier: 0.5,
    credentials_or_secrets: BASELINE_PROBABILITY,
    regulated_health_or_financial: BASELINE_PROBABILITY,
    sensitivity_severity: 0.5,
  };
}

/**
 * Ordered rubric for the `sensitivity_severity` score question. The SDK's `score()` requires at
 * least two descriptions; the returned expected score (0..N-1) is normalised back to `[0, 1]`.
 */
const SENSITIVITY_RUBRIC = [
  "not sensitive — ordinary, non-identifying text",
  "moderately sensitive — contextual or borderline",
  "highly sensitive — clearly private, regulated, or secret",
] as const;

const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0.5);

/**
 * Built-in live client wrapping `@typesafe-ai/sdk` (v0.7). The SDK is imported dynamically so mock
 * mode never loads it. Veilgate's internal per-span questions (keyed `<spanId>::<detector>`) are
 * mapped onto the SDK's `systemOne` question map — `noul()` for the boolean detectors, `score()`
 * with a rubric for `sensitivity_severity` — and each answer is projected back to a probability in
 * `[0, 1]`. An unexpected answer shape or a missing key defaults to `0.5` (cautious, never a silent
 * low). A thrown error propagates to `evaluateSpans`, which fails the whole batch closed.
 */
async function createLiveClient(config: JevConfig): Promise<JevClient> {
  const sdk = await import("@typesafe-ai/sdk");
  const apiKey = config.apiKey ?? process.env.TYPESAFE_API_KEY;
  const client = new sdk.TypeSafeClient({ apiKey, baseURL: config.baseUrl });

  return {
    async systemOne(req: JevRequest): Promise<JevResponse> {
      const questions: Record<string, ReturnType<typeof sdk.noul> | ReturnType<typeof sdk.score>> =
        {};
      for (const q of req.questions) {
        questions[q.key] =
          q.kind === "noul" ? sdk.noul(q.prompt) : sdk.score(q.prompt, SENSITIVITY_RUBRIC);
      }

      const { answers } = await client.systemOne({
        model: req.model,
        state: req.state,
        questions,
      });

      const out: Record<string, number> = {};
      for (const q of req.questions) {
        const answer = answers[q.key];
        if (q.kind === "noul" && answer?.type === "noul") {
          out[q.key] = clamp01(answer.noul);
        } else if (q.kind === "score" && answer?.type === "score") {
          out[q.key] = clamp01(answer.score / (SENSITIVITY_RUBRIC.length - 1));
        } else {
          out[q.key] = 0.5;
        }
      }
      return { answers: out };
    },
  };
}
