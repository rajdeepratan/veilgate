# jev-redact core engine (mock-first) — Plan

## Approach
Stand up a pnpm workspace with a single package `packages/core`. Build the redaction pipeline as
small, independently-tested units (chunker → regex → tokens/batching → Jev adapter+mock → policy →
vault) and compose them in one `redact()` orchestrator. Everything runs offline in `mode:"mock"`;
the live Jev path is implemented behind the same adapter but exercised only by the mock in tests.

## Tech stack
- pnpm workspace, TypeScript 5 (strict, ESM, `"module":"NodeNext"`), Node 22+.
- vitest (test), tsup (build to ESM+types).
- `@typesafe-ai/sdk` — imported only inside `src/jev/adapter.ts` for the live path; never loaded in mock mode.

## Global constraints
- Node 22+, ESM only, TypeScript strict. (from requirements.md)
- `core` makes **no destination network calls** and throws **no 403** — decisions/flags only. (from requirements.md)
- The only outbound call `core` makes is to Jev, and in `mode:"mock"` it makes none. (from requirements.md)
- Config, not constants: model `jev-1.13.0`, baseUrl `https://api.typesafe.ai/v1/systemone`, price `0.042`/MTok, all thresholds. (from requirements.md)
- Server-side only: no browser entry point is bundled; API key read from `TYPESAFE_API_KEY` in live mode only.
- Fail **closed**: a Jev error in live mode must never downgrade a span to ALLOW.

## Files
**Repo root (Task 1)**
- Create `package.json` — workspace root, scripts (`lint`/`test`/`build` fan out to packages).
- Create `pnpm-workspace.yaml` — `packages/*`.
- Create `tsconfig.base.json` — shared strict/ESM compiler options.
- Create `.gitignore` — `node_modules`, `dist`, `.env`, `.slashforge/`.
- Create `.env.example` — `TYPESAFE_API_KEY=`.

**packages/core (Tasks 1–9)**
- Create `packages/core/package.json`, `tsconfig.json`, `tsup.config.ts`, `vitest.config.ts` (Task 1).
- Create `src/types.ts` — all shared types + `ACTION_PRIORITY` (Task 2).
- Create `src/chunker/index.ts` — `chunk()`, `inferFormat()`, format-specific rebuild (Task 3).
- Create `src/regex/patterns.ts`, `src/regex/index.ts` — `scanText()`, `luhnValid()` (Task 4).
- Create `src/jev/tokens.ts` — `estimateTokens()`, `batchSpans()` (Task 5).
- Create `src/jev/fixtures.ts`, `src/jev/mock.ts`, `src/jev/adapter.ts` — `evaluateSpans()` + mock + live (Task 6).
- Create `src/policy/presets.ts`, `src/policy/engine.ts` — `DEFAULT_POLICY`, `evaluate()` (Task 7).
- Create `src/vault/index.ts` — `Vault`, `rehydrate()` (Task 8).
- Create `src/redact.ts` — `redact()` orchestrator (Task 9).
- Create `src/index.ts` — public surface re-exports (Task 9).
- Tests alongside under `packages/core/test/*.test.ts` (one per task).

## Risks & edge cases
- **Text reassembly:** a span may be redacted in part (regex substring) or whole (policy). Tracked
  by a single `workingText: Map<spanId,string>`; rebuild uses offsets captured at chunk time, so
  repeated identical sentences don't cross-contaminate.
- **Overlapping policy bands:** resolved by `ACTION_PRIORITY` max + rule-order tie-break (Task 7 tests it explicitly).
- **Luhn false positives:** credit-card regex gated by `luhnValid()`; a 16-digit non-Luhn string must NOT match.
- **Benign tokens:** a bare UUID / order id must produce no regex match and (in mock) all-low detectors → ALLOW.
- **Batching:** a single span exceeding the per-call budget still dispatches as its own batch (never dropped).
- **Fail-closed:** live-mode adapter error → caller gets REROUTE_LOCAL for affected spans, never ALLOW (unit-tested with an injected throwing client).

## Test strategy
Pure unit tests per unit (vitest), then an end-to-end `redact.test.ts` over fixtures covering every
detector and every action, all in `mode:"mock"` with no env key set. Round-trip
`rehydrate(redact(x).output, vault) === x` for redactable-only payloads. `pnpm lint && pnpm test &&
pnpm build` is the Phase 6 gate.
