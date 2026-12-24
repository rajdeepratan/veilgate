---
name: run-checks
description: Run the full workspace gate — build, lint, test — across every package
disable-model-invocation: true
allowed-tools: Bash(pnpm *)
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

Run the full workspace verification gate, in order, and report the result with evidence. Stop at the
first failing step and show its output — do not continue past a failure.

Build goes first, as in CI: packages resolve each other through `dist/`.

1. Build: `pnpm -r build`
2. Lint (type-check): `pnpm -r lint`
3. Test: `pnpm -r test` — report the passed/failed counts per package

All green → say so with the test counts. Any failure → show the failing command's output verbatim
and stop.
