---
title: Changelog
description: Veilgate's release history. The six packages are versioned in lockstep; v0.1.0 is the initial public release on npm.
---

Veilgate follows [semantic versioning](https://semver.org), and the six packages are released **in
lockstep** — one release is one version across all of them. The full history also lives in
[`CHANGELOG.md`](https://github.com/rajdeepratan/veilgate/blob/main/CHANGELOG.md) and the
[GitHub releases](https://github.com/rajdeepratan/veilgate/releases).

## 0.1.1 — unreleased

### Fixed

- **Live Jev adapter verified** — rewrote the built-in `@typesafe-ai/sdk` wrapper to the real v0.7
  API (`TypeSafeClient`, a `noul()` / `score()` question map, nested answer parsing); now
  type-checked against the SDK and covered by an integration test against the real API, so
  `mode: "live"` works in production without injecting a client.

## 0.1.0 — 2026-11-30

Initial public release — all six packages published to npm.

### Added

- **`veilgate`** — the core engine: chunk → regex fast-path → Jev adapter (+ deterministic mock) →
  priority-ordered policy engine → reversible vault, behind `redact()` / `rehydrate()`. Fail-closed;
  Jev only ever sees the post-regex payload.
- **`veilgate-policy`** — four presets (`balanced`, `gdpr-strict`, `hipaa-safe-harbor`,
  `soc2-secrets`) and a declarative YAML/JSON policy loader with preset inheritance.
- **`veilgate-proxy`** — framework-agnostic HTTP gateway + a dependency-free Node handler.
- **`veilgate-ai-sdk`** — Vercel AI SDK redaction middleware.
- **`veilgate-langchain`** — LangChain redaction `Runnable`.
- **`veilgate-cli`** — the `veilgate` command (`redact`, `bench`).
- Astro documentation site, 113 tests, and CI + release workflows.

:::caution[Known limits at 0.1.0]
The built-in live Jev adapter is **unverified** against the real `@typesafe-ai/sdk` — inject a
verified client for production (mock mode is fully tested). Presets are tunable starting points,
**not certified** compliance. Jev performance figures are TypeSafe's published numbers for the
model, not benchmarks of this library.
:::
