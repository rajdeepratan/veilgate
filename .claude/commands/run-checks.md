---
name: run-checks
description: Run the full workspace gate — lint, test, build — across every package
disable-model-invocation: true
allowed-tools: Bash(pnpm *)
generated_by: slashforge@5.3.1
generated_at: 2026-11-28T19:29:14Z
---

Run the full workspace verification gate, in order, and report the result with evidence. Stop at the
first failing step and show its output — do not continue past a failure.

1. Lint (type-check): `pnpm -r lint`
2. Test: `pnpm -r test` — report the passed/failed counts per package
3. Build: `pnpm -r build`

All green → say so with the test counts. Any failure → show the failing command's output verbatim
and stop.
