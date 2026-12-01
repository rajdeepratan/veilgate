# Veilgate — Status

The one file to read to learn where the project stands. Updated as changes move through the
`/slashforge-code` lifecycle.

## Active

_Nothing in flight._ `docs/slashforge/active/` is empty. New changes land in a fresh
`active/<change-slug>/` when a `/slashforge-code` run starts.

## Recently archived

| Slug | Built | Archived |
|---|---|---|
| `jev-redact-core` | `veilgate` (core engine) | 2026-11-30 |
| `policy-presets` | `veilgate-policy` | 2026-11-30 |
| `middleware-proxy` | `veilgate-proxy` | 2026-11-30 |
| `middleware-vercel` | `veilgate-ai-sdk` | 2026-11-30 |
| `middleware-langchain` | `veilgate-langchain` | 2026-11-30 |
| `cli-benchmark` | `veilgate-cli` | 2026-11-30 |

Completed changes move to `docs/slashforge/archive/<change-slug>/` on merge.

## Snapshot (2026-11-30)

**Shipped and released.**

- **Published to npm** — all six packages at **v0.1.0** (public, with provenance): `veilgate` (48
  tests), `veilgate-policy` (19), `veilgate-proxy` (10), `veilgate-ai-sdk` (10), `veilgate-langchain`
  (11), `veilgate-cli` (15) — **113 total**, green.
- **Git + GitHub** — `rajdeepratan/veilgate`, imported feature-by-feature; `delete_branch_on_merge`
  on; only `main` remains.
- **Docs live** — the Astro datasheet site deploys to **https://rajdeepratan.com/veilgate** (its own
  Vercel project at the subpath; routed from the main site). Includes a Changelog page in the nav.
- **Automation** — CI (`pnpm -r lint/test/build` + docs build) on every PR; **Changesets** drives
  releases (version PR → publish + tags + GitHub releases on merge). `CHANGELOG.md` + per-package
  changelogs.
- **Live Jev adapter rewritten** — `createLiveClient` now targets the real `@typesafe-ai/sdk` v0.7
  API (`TypeSafeClient`, `noul()`/`score()` question map, nested answer parsing) and is
  **type-checked** against it. A gated integration test (`test:integration`) exists but is **not yet
  run against the real API**.
- Jev performance figures attributed to TypeSafe throughout (old `TODO.md` task done).

**Open / next**

- **Verify the live path at runtime** — run `pnpm --filter veilgate test:integration` with a funded
  `TYPESAFE_API_KEY`. On success, drop the "live adapter unverified" caveat and tick the roadmap
  item (constitution §10).
- Standing honest limits (constitution §9–§10): presets are tunable, **not certified**; the live
  path is unverified until the above passes.
