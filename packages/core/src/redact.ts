import { chunk } from "./chunker/index.js";
import { DEFAULT_JEV_CONFIG, evaluateSpans } from "./jev/adapter.js";
import { evaluate } from "./policy/engine.js";
import { DEFAULT_POLICY } from "./policy/presets.js";
import { scanText } from "./regex/index.js";
import { Vault } from "./vault/index.js";
import type {
  Action,
  Decision,
  Payload,
  RedactOptions,
  RedactResult,
  RedactStats,
  Span,
} from "./types.js";

function emptyActionCounts(): Record<Action, number> {
  return { ALLOW: 0, REDACT_AND_FORWARD: 0, REROUTE_LOCAL: 0, BLOCK: 0 };
}

/**
 * Detect and redact PII/secrets in a payload. Pure decide+transform: it calls Jev (never in
 * mock mode) but never contacts a destination LLM and never throws a 403 — BLOCK/REROUTE surface
 * as decisions and the `blocked` flag for the caller to act on.
 */
export async function redact(
  payload: Payload,
  options: RedactOptions = {},
): Promise<RedactResult> {
  const policy = options.policy ?? DEFAULT_POLICY;
  const mode = options.mode ?? "mock";
  const jevConfig = { ...DEFAULT_JEV_CONFIG, ...options.jev };

  const { spans, rebuild } = chunk(payload, options.format);
  const vault = new Vault();
  const decisions: Decision[] = [];
  const workingText = new Map<string, string>();
  // The whole payload, so placeholders in keys and unscanned fields are reserved too.
  vault.reserve(typeof payload === "string" ? payload : JSON.stringify(payload));
  for (const span of spans) workingText.set(span.id, span.text);

  // Stage 1: deterministic regex fast-path — redact matched substrings in place.
  let regexRedactions = 0;
  for (const span of spans) {
    const matches = scanText(span.text);
    if (matches.length === 0) continue;
    let text = span.text;
    // Apply right-to-left so earlier match indices stay valid.
    for (const match of [...matches].sort((a, b) => b.index - a.index)) {
      const placeholder = vault.store(match.value, match.type);
      text = text.slice(0, match.index) + placeholder + text.slice(match.index + match.value.length);
      regexRedactions++;
      decisions.push({
        spanId: span.id,
        action: "REDACT_AND_FORWARD",
        via: "regex",
        regexType: match.type,
        placeholder,
      });
    }
    workingText.set(span.id, text);
  }

  // Ambient context for the sliding-window projection, built from the POST-regex payload so
  // locally-stripped secrets are never transmitted to the Jev API (hybrid local-first).
  const redactedSoFar = rebuild(workingText);
  const state =
    typeof redactedSoFar === "string" ? redactedSoFar : JSON.stringify(redactedSoFar);

  // Stage 2: semantic evaluation of the residual (post-regex) spans.
  const residual: Span[] = spans
    .map((span) => ({ id: span.id, text: workingText.get(span.id) ?? "", path: span.path }))
    .filter((span) => span.text.trim().length > 0);
  const { results, calls } = await evaluateSpans({
    spans: residual,
    state,
    config: jevConfig,
    mode,
    client: options.client,
  });

  // Stage 3: policy decision + transform per span.
  const actions = emptyActionCounts();
  let blocked = false;
  for (const span of residual) {
    const detectors = results.get(span.id);
    if (!detectors) continue;
    const { action, rule } = evaluate(detectors, policy);
    actions[action]++;
    const decision: Decision = { spanId: span.id, action, via: "jev", detectors, matchedRule: rule };
    if (action === "REDACT_AND_FORWARD") {
      const type = rule?.placeholderType ?? "PII";
      const placeholder = vault.store(workingText.get(span.id) ?? span.text, type);
      workingText.set(span.id, placeholder);
      decision.placeholder = placeholder;
    } else if (action === "BLOCK") {
      blocked = true;
    }
    decisions.push(decision);
  }

  const stats: RedactStats = {
    spans: spans.length,
    regexRedactions,
    jevSpans: residual.length,
    jevCalls: calls,
    actions,
  };

  return { output: rebuild(workingText), decisions, vault, blocked, stats };
}
