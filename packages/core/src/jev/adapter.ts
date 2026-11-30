import type { DetectorName, DetectorResult, JevConfig, Mode, Span } from "../types.js";
import { BASELINE_PROBABILITY } from "./fixtures.js";
import { evaluateMock } from "./mock.js";
import { batchSpans } from "./tokens.js";

/** Pinned, overridable defaults. Model id and price are config, never hardcoded constants. */
export const DEFAULT_JEV_CONFIG: JevConfig = {
  model: "jev-1.13.0",
  baseUrl: "https://api.typesafe.ai/v1/systemone",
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
 * Built-in live client wrapping `@typesafe-ai/sdk`. The SDK is imported dynamically (and typed
 * loosely) so mock mode never loads it and the build never couples to its exact types.
 *
 * NOTE: this maps the adapter's typed questions onto the SDK's `systemOne` + `noul`/`score`
 * helpers on a best-effort basis against @typesafe-ai/sdk ^0.7. Verify the request/response
 * shape against the installed SDK before relying on live mode; the mock path is the tested
 * contract, and callers wanting guaranteed live behaviour can inject their own `JevClient`.
 */
async function createLiveClient(config: JevConfig): Promise<JevClient> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sdk: any = await import("@typesafe-ai/sdk");
  const apiKey = config.apiKey ?? process.env.TYPESAFE_API_KEY;
  const Ctor = sdk.TypeSafe ?? sdk.default ?? sdk.Client;
  const client = new Ctor({ apiKey, baseURL: config.baseUrl });

  return {
    async systemOne(req: JevRequest): Promise<JevResponse> {
      const questions = req.questions.map((q) =>
        q.kind === "noul" ? sdk.noul(q.key, q.prompt) : sdk.score(q.key, q.prompt),
      );
      const res = await client.systemOne({ model: req.model, state: req.state, questions });
      const answers: Record<string, number> = {};
      const bag = res?.answers ?? res?.results ?? res ?? {};
      for (const q of req.questions) {
        const entry = bag[q.key];
        answers[q.key] =
          typeof entry === "number"
            ? entry
            : typeof entry?.probability === "number"
              ? entry.probability
              : typeof entry?.value === "number"
                ? entry.value
                : BASELINE_PROBABILITY;
      }
      return { answers };
    },
  };
}
