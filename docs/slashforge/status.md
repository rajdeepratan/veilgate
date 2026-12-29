# Veilgate — Status

The one file to read to learn where the project stands. Updated as changes move through the
`/slashforge-code` lifecycle.

## Active

- **vercel-redaction-gap**: the Vercel adapter inspects tool calls, tool results and files, and
  refuses what it cannot read. PR #32 is open. Four gaps in tool-call arguments are recorded in its
  requirements.

## Recently archived

| Slug | Built | Archived |
|---|---|---|
| `docs-marker-redesign` | docs site: Marker + Material You redesign (#26) | 2026-12-01 |
| `jev-redact-core` | `veilgate` (core engine) | 2026-11-30 |
| `policy-presets` | `veilgate-policy` | 2026-11-30 |
| `middleware-proxy` | `veilgate-proxy` | 2026-11-30 |
| `middleware-vercel` | `veilgate-ai-sdk` | 2026-11-30 |
| `middleware-langchain` | `veilgate-langchain` | 2026-11-30 |
| `cli-benchmark` | `veilgate-cli` | 2026-11-30 |

Completed changes move to `docs/slashforge/archive/<change-slug>/` on merge.

## Snapshot (2026-12-24)

**Shipped and released.**

- **Published to npm** — all six packages at **v0.1.1** (public, with provenance): `veilgate` (54
  tests), `veilgate-policy` (19), `veilgate-proxy` (10), `veilgate-ai-sdk` (101), `veilgate-langchain`
  (11), `veilgate-cli` (15) — **210 total**, green.
- **Git + GitHub** — `rajdeepratan/veilgate`, imported feature-by-feature; `delete_branch_on_merge`
  on.
- **Docs live** — the Astro docs site (Marker + Material You design) deploys to **https://rajdeepratan.com/veilgate** (its own
  Vercel project at the subpath; routed from the main site). Includes a Changelog page in the nav.
- **Automation** — CI (`pnpm -r lint/test/build` + docs build) on every PR; **Changesets** drives
  releases (version PR → publish + tags + GitHub releases on merge). `CHANGELOG.md` + per-package
  changelogs.
- **Live Jev adapter rewritten** — `createLiveClient` now targets the real `@typesafe-ai/sdk` v0.7
  API (`TypeSafeClient`, `noul()`/`score()` question map, nested answer parsing) and is
  **type-checked** against it and verified by a `test:integration` run against the real API.
- Jev performance figures attributed to TypeSafe throughout (old `TODO.md` task done).

**Open / next**

- **Release** — a patch changeset is pending: the published 0.1.1 packages export `VERSION` as
  `0.1.0`. The source is fixed and `pnpm version-packages` now keeps it in step.
- Standing honest limits (constitution §9–§10): presets are tunable, **not certified**; the Jev
  figures are TypeSafe's published numbers for the model, not this library's benchmarks.
