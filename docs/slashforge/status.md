# Veilgate — Status

The one file to read to learn where the project stands. Updated as changes move through the
`/slashforge-code` lifecycle.

## Active

Six build-specs from the initial package work sit in `active/` — each shipped and green, but never
formally archived (there is no git/merge flow yet, so nothing triggered the Phase-10 archive):

| Slug | Package it built | State |
|---|---|---|
| `jev-redact-core` | `veilgate` (core engine) | shipped |
| `policy-presets` | `veilgate-policy` | shipped |
| `middleware-proxy` | `veilgate-proxy` | shipped |
| `middleware-vercel` | `veilgate-ai-sdk` | shipped |
| `middleware-langchain` | `veilgate-langchain` | shipped |
| `cli-benchmark` | `veilgate-cli` | shipped |

Once the repo is a git repository and these land on a base branch, move each to
`docs/slashforge/archive/<slug>/` and record it below. New changes land in a fresh
`active/<change-slug>/` when a `/slashforge-code` run starts.

## Recently archived

_None yet._ Completed changes move to `docs/slashforge/archive/<change-slug>/` on merge, listed here
with their merge date.

## Snapshot (2026-11-28)

- Six packages shipped and green: `veilgate` (48 tests), `veilgate-policy` (19), `veilgate-proxy`
  (10), `veilgate-ai-sdk` (10), `veilgate-langchain` (11), `veilgate-cli` (15) — **113 total**.
- Astro docs site (`site/`) built and serving at `/veilgate` (datasheet design + Architecture page).
- Open: `TODO.md` — attribute the Jev performance figures to TypeSafe. Live Jev path still unverified
  (constitution §10).
