# jev-redact CLI + benchmark suite — Plan

## Approach
Add `apps/cli` (and `apps/*` to the workspace). Keep logic pure and I/O injected: `runCli(argv, io)`
parses with `util.parseArgs` and dispatches to `redact`/`bench`; the `bin` wires real stdin/fs/stdout.
Metrics and benchmarking are pure functions tested directly; the CLI is tested through `runCli` with a
fake `io` (no process spawning).

## Tech stack
- `@typesafe-ai/jev-redact` (`redact`, `estimateTokens`, `DEFAULT_JEV_CONFIG`, types) +
  `@typesafe-ai/jev-redact-policy` (`getPreset`) — workspace deps.
- Node built-ins only: `util.parseArgs`, `node:fs/promises`, `node:process`. No CLI framework.
- vitest, tsup, tsc.

## Global constraints
- Node 22+, ESM, TS strict. (from requirements.md)
- No CLI-framework dependency — `util.parseArgs`. (from requirements.md)
- I/O is injected (`CliIo`) so `runCli` is deterministic and testable. (from requirements.md)
- core/policy built before the CLI resolves them (root `pnpm -r build` / verify).

## Files
- Modify `pnpm-workspace.yaml` — add `apps/*` (Task 1).
- Create `apps/cli/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}` (Task 1).
- Create `apps/cli/src/index.ts` — temp `VERSION` (Task 1); full re-exports (Task 4).
- Create `apps/cli/src/metrics.ts` — `computeMetrics`, `percentile` (Task 2).
- Create `apps/cli/src/bench.ts` — `parseDataset`, `runBench`, bench types (Task 3).
- Create `apps/cli/src/report.ts` — `formatRedactReport`, `formatBenchReport` (Task 4).
- Create `apps/cli/src/cli.ts` — `runCli`, `CliIo`, `redactReport` (Task 4).
- Create `apps/cli/src/bin.ts` — shebang entry wiring real I/O (Task 4).
- Create `apps/cli/fixtures/sample.jsonl` — a tiny labeled dataset (Task 4).
- Tests under `apps/cli/test/*.test.ts`.

## Risks & edge cases
- **Workspace glob:** `apps/*` must be added or pnpm won't link the package; Task 1 does it and
  verifies with an install.
- **Non-serializable result:** `redact()` returns a `Vault` instance — the CLI builds a plain
  `{ output, blocked, decisions, stats }` report for JSON, never stringifies the vault.
- **Divide-by-zero in metrics:** precision/recall/F1 default to 0 when denominators are 0 — tested.
- **Percentile bounds:** nearest-rank with clamping; p=100 → max, empty input → 0.
- **bin shebang:** tsup `banner` adds `#!/usr/bin/env node`; `bin` maps to `dist/bin.js`.
- **stdin/file I/O:** only in `bin.ts`; `runCli` takes them via `io`, so tests never touch the real
  filesystem or process streams.

## Test strategy
Pure unit tests for `computeMetrics` and `percentile` (known inputs). `runBench` over a hand-labeled
fixture asserts an exact confusion matrix and non-negative latency/positive cost. `runCli` is driven
with a fake `io`: redact-to-JSON, redact-from-stdin-blocked, bench-to-JSON, and unknown-command
(non-zero exit, stderr usage). `pnpm -r lint && test && build` is the gate.
