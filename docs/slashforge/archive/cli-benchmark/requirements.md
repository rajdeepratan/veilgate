# jev-redact CLI + benchmark suite — Requirements

## Goal
Build `apps/cli` (`@typesafe-ai/jev-redact-cli`, bin `jev-redact`): a command-line tool to redact
text ad hoc and to benchmark a policy against a labeled dataset (precision / recall / F1, p50/p95
latency, estimated cost), so thresholds can be tuned before blocking modes are enabled.

## Problem
The engine, presets, and gateway exist, but the spec's core operational requirement — *"map
false-positive vs false-negative tradeoffs before enabling blocking modes"* — has no tool. Teams
need to point a preset at their own domain data and see the confusion matrix and latency/cost, and
to redact a string from the shell without writing code.

## Behaviour
```
# redact a string (or stdin), print output + decisions + stats
$ jev-redact redact "My name is Alice Johnson." --policy balanced
$ echo "ssn 123-45-6789" | jev-redact redact --json

# benchmark a policy against a labeled JSONL dataset
$ jev-redact bench data.jsonl --policy hipaa-safe-harbor
precision 0.94  recall 0.90  f1 0.92   p50 0.4ms  p95 1.1ms   est $0.21 / 10k reqs
```

- `redact [text]`: redact `text` (or stdin when omitted) under `--policy <preset>` (default
  `balanced`), `--mode mock|live` (default `mock`). Prints a human report, or JSON with `--json`.
  Exit 0; a blocked payload is reported (not an error exit).
- `bench <file>`: read a JSONL dataset where each line is `{ "text": string, "label": "sensitive" | "safe" }`.
  For each record, run `redact` and classify the prediction (`blocked`, any REDACT/REROUTE decision,
  or any regex redaction ⇒ *sensitive*; otherwise *safe*). Report a confusion matrix, precision,
  recall, F1, p50/p95 per-record latency, and estimated input cost per 10k requests (tokens ×
  `inputPricePerMTok`). Human report or `--json`.
- Unknown/missing command or a bad dataset → non-zero exit with a usage/error message on stderr.

## Constraints & out of scope
- **In scope:** `jev-redact redact` and `jev-redact bench`, metrics computation, JSONL dataset
  parsing, text + JSON reporting, a testable `runCli(argv, io)` entry, full unit + integration tests.
- **Out of scope:** Vercel/LangChain/MCP adapters, Redis vault, Python, live-API benchmarking harness
  beyond passing `--mode live` through, fancy TTY/colors. A tiny sample dataset ships as a fixture.
- Deps: `@typesafe-ai/jev-redact` + `@typesafe-ai/jev-redact-policy` (workspace). **No CLI-framework
  dependency** — Node's built-in `util.parseArgs`. Add `apps/*` to the pnpm workspace. Node 22+, ESM,
  TS strict, same toolchain.
- Core/policy must be built before the CLI resolves them (root `pnpm -r build` / verify handles it).

## Success criteria
- `runCli(["redact", "My name is Alice Johnson.", "--json"], io)` exits 0 and the JSON written to
  stdout has a redacted `output` containing `[REDACTED_PII` and a `stats` object.
- `runCli(["redact"], io)` with stdin `"the admin password is hunter2"` reports `blocked: true`.
- `computeMetrics` returns correct precision/recall/F1 for a known confusion matrix (incl. the
  divide-by-zero cases → 0).
- `percentile` returns correct p50/p95 for a known sample.
- `runCli(["bench", <fixture>], io)` exits 0 and prints precision/recall/f1 and p50/p95; with `--json`
  the parsed output carries `metrics`, `latencyP50Ms`, `latencyP95Ms`, `estCostPer10kUsd`.
- Unknown command exits non-zero with a usage message on stderr.
- `pnpm -r lint && test && build` green across the workspace.
