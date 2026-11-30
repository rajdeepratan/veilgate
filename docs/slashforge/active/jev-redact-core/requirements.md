# jev-redact core engine (mock-first) — Requirements

## Goal
Build `packages/core`: a pure, framework-agnostic TypeScript library that detects and redacts
PII/secrets in a payload using a hybrid regex + Jev (TypeSafe System One) pipeline, fully
testable offline with no API key.

## Problem
Enterprises sending context to public LLMs need to strip PII/secrets first. Regex alone misses
contextual identifiers; an LLM firewall is slow and costly. Jev's non-autoregressive calibrated
probabilities make fast, speculative, per-span policy evaluation viable — but no open-source core
engine wires regex + Jev + calibrated routing + a reversible vault together. This cycle builds
that core. Middlewares, the Python port, and the policy-preset package wrap it in later cycles.

## Behaviour
A caller invokes a single entry point:

```ts
const result = await redact(payload, { policy, mode });
// result: { output, decisions[], vault, blocked, stats }
```

- `payload` is text, a JSON object, or a chat-message array.
- The engine splits the payload into spans, runs a deterministic regex fast-path, batches the
  remaining spans into one Jev `systemOne()` call (mocked in `mode: "mock"`), evaluates calibrated
  probabilities against the policy, and returns a **decision per span** plus a transformed
  `output` with redactable spans replaced by typed placeholders (`[REDACTED_PII_NAME_1]`).
- `core` **decides and transforms only** — it never calls a destination LLM, never dispatches to a
  local LLM, never throws a 403. `REROUTE_LOCAL` and `BLOCK` surface as decisions/flags
  (`blocked: true`) for the caller to act on.
- `rehydrate(text, vault)` restores original values from placeholders (for response streams).
- The only outbound network call `core` ever makes is to Jev — and in `mode: "mock"` it makes none.

## Constraints & out of scope
- **In scope:** span chunker (text / JSON / chat), regex fast-path (AWS, GCP, Azure, JWT, SSN,
  credit-card w/ Luhn), Jev adapter over `@typesafe-ai/sdk` with a mock runtime + recorded
  fixtures, calibrated policy engine (priority-ordered, configurable thresholds) with one default
  preset, in-memory reversible vault, token-budget batching guard, sliding-window context
  projection (whole document as ambient `state`, questions framed at sub-spans).
- **Out of scope this cycle:** Python package, all `middleware-*` packages, the CLI/benchmark
  suite, Redis-backed vault, the full `policy` preset package (gdpr-strict/hipaa-safe-harbor/
  soc2-secrets) — only the policy *mechanism* + one default preset ship here.
- **Config, not constants:** model ID (default `jev-1.13.0`), base URL
  (`https://api.typesafe.ai/v1/systemone`), input price (`$0.042/MTok`), all policy thresholds.
- Server-side only; no browser key exposure (enforced by docs + no bundled browser entry).
- Node 22+, ESM, TypeScript strict. pnpm workspace, vitest, tsup.

## Policy model (resolves the spec's overlapping bands)
Each policy is a list of rules `{ detector, op, threshold, action }`. A span's detectors each
produce a calibrated P-value; every matching rule proposes an action; the span's final action is
the **highest priority** proposed: `BLOCK > REDACT_AND_FORWARD > REROUTE_LOCAL > ALLOW`. ALLOW is
the floor when no rule fires. Detectors (from the spec): `direct_pii`, `contextual_quasi_identifier`,
`credentials_or_secrets`, `regulated_health_or_financial` (all Noul), `sensitivity_severity` (Score).

## Success criteria
- `redact()` returns correct per-span decisions and a placeholder-substituted `output` for a suite
  of fixtures covering each detector and each action, with **no API key set** (mock mode).
- Regex fast-path redacts a real AWS key / JWT / Luhn-valid card / SSN with zero Jev calls for
  those spans, and does **not** flag a benign UUID or order ID.
- `rehydrate(redact(x).output, vault) === x` for redactable-only payloads (round-trip).
- Overlapping-band span (e.g. credentials P=0.95) resolves to the single highest-priority action.
- Token-budget guard splits an over-cap batch into multiple `systemOne()` calls.
- `pnpm lint`, `pnpm test`, `pnpm build` all green.
