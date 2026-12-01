# Veilgate — Constitution

The non-negotiables. These must never be violated; the generated rule files in `.claude/rules/`
reference this file rather than restating it. Human-authored — edit deliberately.

## 1. The core is a pure trust boundary

- `redact()` **never calls your destination model** and **never throws on a block** — a `BLOCK`
  sets `blocked: true`; the caller refuses to forward. The engine is decide-and-transform only.
- The core (`veilgate`) **depends on nothing internal** — only `@typesafe-ai/sdk`. Dependencies run
  one way: integrations depend on the core, never the reverse. No cycles, no back-edges.

## 2. Fail closed — never a silent ALLOW

- A Jev error is never downgraded to `ALLOW`; it is forced to at least `REROUTE_LOCAL`.
- A missing reroute handler and any payload that cannot be inspected (a stream) **refuse the
  request** rather than pass content through un-redacted.
- No `catch` may turn an error into an allow.

## 3. Only the post-regex payload reaches Jev

- The deterministic regex fast-path runs **before** Jev. Jev (`systemOne()`) is only ever sent the
  post-regex spans — a locally stripped secret is never transmitted. This is guarded by a regression
  test (`packages/core/test/redact.test.ts`); it must stay true.

## 4. Redaction is reversible and exact

- Every redaction is stored placeholder → original in the vault; `rehydrate()` round-trips exactly,
  resolving nested placeholders until stable. Redaction is never lossy.

## 5. Policy decisions are priority-ordered

- When several rules fire for one span, the highest-priority action wins:
  `BLOCK > REDACT_AND_FORWARD > REROUTE_LOCAL > ALLOW` (`ACTION_PRIORITY`).

## 6. Config, not constants

- Model id, base URL, price, and thresholds are injected configuration — never hardcoded literals in
  the decision path.

## 7. Mock-first and hermetic

- Mock mode is the default: deterministic, no network, no API key. Tests inject clients/IO — no real
  network, no process spawning.

## 8. Platform & method

- Strict **ESM**, **Node 22+**, **strict TypeScript** (`.js` import specifiers; `tsc --noEmit` is the
  lint). Changes land **test-first** (red → green).

## 9. Presets are starting points, not certifications

- The compliance presets (`gdpr-strict`, `hipaa-safe-harbor`, `soc2-secrets`, `balanced`) are tunable
  defaults, not certified compliance. Documentation must not claim certification.

## 10. The live Jev path is verified and type-safe against the SDK

- The built-in live wrapper around `@typesafe-ai/sdk` is written to the real SDK (v0.7:
  `TypeSafeClient`, a `noul()` / `score()` question map, nested-answer parsing), type-checked against
  it, and covered by a hermetic contract test (runs in CI) plus a key-gated integration test against
  the real API. `mode: "live"` works in production as-is; injecting a `client` is for control over how
  the SDK client is built, not a correctness workaround. Any change to the wrapper must keep it
  type-safe against the installed SDK and keep both tests green.
