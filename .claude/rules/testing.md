---
name: testing
description: Vitest conventions — test-first, hermetic, inject IO and clients
paths:
  - "packages/**/*.test.ts"
  - "apps/**/*.test.ts"
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

vitest, one `*.test.ts` per concern under each package's `test/`. **Test-first (red → green)** —
see `docs/slashforge/constitution.md`. 187 tests across the workspace today; keep them green.

## Hermetic — no real network, no spawning

- Mock mode is the default and is fully deterministic (fixtures). Tests must not hit the network or
  the real Jev API.
- The one exception is `packages/core/test/live.integration.test.ts`: it calls the real API, is left
  out of `pnpm test`, and runs only via `TYPESAFE_API_KEY=… pnpm --filter veilgate test:integration`.
- Inject the dependency instead of reaching for the real one:
  - A `JevClient` via `redact(payload, { mode: "live", client })` — a fake `systemOne` that asserts
    on `req.state` and returns detector probabilities.
  - CLI I/O via `runCli(argv, io)` with a fake `CliIo` — never spawn the bin.
  - Proxy/middleware destinations via injected `forward` / `reroute` / `doGenerate` handlers.

  ✓ Correct: `const client = { systemOne: async (req) => ({ answers: {...} }) };`

  ✗ Wrong: a test that calls `process.env.TYPESAFE_API_KEY` and hits the live endpoint.

## What to assert

- Behaviour, not mock call counts. For a fail-closed path, assert the request is refused / forced to
  reroute — never silently `ALLOW`.
- Round-trip: `rehydrate(r.output, r.vault)` restores the exact original.
- A regression test must fail before the fix and pass after (red → green); don't keep a test that
  passed the first time.

## Running

- Whole workspace: `pnpm -r test`. One package: `cd packages/<pkg> && pnpm test` (or `vitest`).
