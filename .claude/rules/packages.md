---
name: packages
description: Monorepo package layout, dependency direction, and package.json shape
paths:
  - "packages/**"
  - "apps/**"
  - "pnpm-workspace.yaml"
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

pnpm workspace: `packages/*` + `apps/*`. One concern per package.

## The packages (npm names, unscoped "veilgate" brand)

| Dir | npm name | Concern |
|---|---|---|
| `packages/core` | `veilgate` | The engine: `redact()` / `rehydrate()` |
| `packages/policy` | `veilgate-policy` | Presets + YAML/JSON policy loader |
| `packages/middleware-proxy` | `veilgate-proxy` | Gateway + Node HTTP handler |
| `packages/middleware-vercel` | `veilgate-ai-sdk` | Vercel AI SDK middleware |
| `packages/middleware-langchain` | `veilgate-langchain` | LangChain `Runnable` |
| `apps/cli` | `veilgate-cli` | `redact` / `bench` commands, bin `veilgate` |

## Dependency direction — one way

- **`veilgate` (core) depends on nothing internal.** Its only runtime dep is `@typesafe-ai/sdk`.
- Every other package depends on `veilgate` via `"veilgate": "workspace:*"`. Nothing depends on an
  integration. The one extra edge is the CLI, which also pulls in `veilgate-policy` for presets.
- Never introduce a back-edge (core importing an integration) or a cycle.

## package.json shape (match the existing packages)

- `"type": "module"`, `"exports"` pointing at `dist/`, scripts `test: vitest run`, `build: tsup`,
  `lint: tsc --noEmit`.
- Framework deps are **peer** deps, not runtime deps: `ai` (`^7`) for `veilgate-ai-sdk`,
  `@langchain/core` (`^0.3`) for `veilgate-langchain`.
- All six packages share one version (`fixed` in `.changeset/config.json`); releases go through
  Changesets (see `git.md`). Each `package.json` has a `repository` field, needed for npm provenance.
- Build before lint or test on a fresh checkout: packages resolve each other through `dist/`.
- A new package is scaffolded with the `add-package` skill — do not hand-assemble it.
