# veilgate-cli

The `jev-redact` command-line tool: redact text from the shell, and **benchmark** a policy against
your own labeled data so you can tune thresholds before enabling blocking modes.

## Install

```sh
npm install -g veilgate-cli   # or: npx veilgate-cli ...
```

## Redact

```sh
# redact an argument (mock mode — no API key needed)
jev-redact redact "My name is Alice Johnson, card 4242 4242 4242 4242." --policy balanced

# redact from stdin, as JSON
echo "ssn 123-45-6789" | jev-redact redact --json

# use your own Jev key for live evaluation
TYPESAFE_API_KEY=sk-... jev-redact redact "the VP who moved to Austin" --mode live
```

Human output shows status (`OK` / `BLOCKED`), the redacted text, and per-run stats; `--json` emits
`{ output, blocked, decisions, stats }`.

## Benchmark

Point a policy at a JSONL dataset where each line is `{ "text": string, "label": "sensitive" | "safe" }`:

```sh
jev-redact bench data.jsonl --policy hipaa-safe-harbor
```
```
policy hipaa-safe-harbor   n=8
precision 1.00  recall 1.00  f1 1.00
confusion tp=5 fp=0 fn=0 tn=3
latency   p50 0.03ms  p95 0.89ms
est cost  $0.0044 / 10k reqs
```

A prediction counts as *sensitive* when the engine blocks, redacts, reroutes, or regex-strips the
record. Use the report to map false-positive vs false-negative tradeoffs for your domain before
turning on blocking. A sample dataset ships at `fixtures/sample.jsonl`. Add `--json` for machine
output (`metrics`, `latencyP50Ms`, `latencyP95Ms`, `estCostPer10kUsd`).

## Options

| Flag | Values | Default |
|------|--------|---------|
| `--policy` | `balanced` · `gdpr-strict` · `hipaa-safe-harbor` · `soc2-secrets` | `balanced` |
| `--mode` | `mock` · `live` | `mock` |
| `--json` | — | off |

Built on Node's `util.parseArgs` — no CLI-framework dependency. The library entry also exports
`runCli`, `runBench`, `parseDataset`, `computeMetrics`, and `percentile` for embedding or testing.
