# Veilgate — Architecture

Generated from codebase exploration; refresh as the system grows. The non-negotiables live in
`constitution.md`; this is the stack, the commands, and the shape.

## What it is

An open-source **PII/DLP redaction firewall for LLM pipelines**, built on TypeSafe AI's **Jev**
("System One") calibrated model. It sits between an app and a cloud model: strips PII and secrets
out of every payload before it leaves the boundary, then re-hydrates the model's reply. Mock-first.

## Stack

| Concern | Choice |
|---|---|
| Language / runtime | TypeScript, strict ESM, Node 22+ |
| Monorepo | pnpm workspace (`packages/*`, `apps/*`) |
| Build | tsup (per package) |
| Test | vitest (114 tests across the workspace) |
| Lint | `tsc --noEmit` (no ESLint/Prettier) |
| External dep | `@typesafe-ai/sdk` (the Jev model SDK) |
| Docs site | Astro 7 in `site/` (not a workspace member) |

## Commands

```bash
pnpm install            # link the workspace
pnpm -r build           # tsup, every package → dist/
pnpm -r test            # vitest, every package
pnpm -r lint            # tsc --noEmit, every package
node examples/demo.mjs  # end-to-end demo (after build); `pnpm demo` builds first
cd site && npm run dev  # docs site → http://localhost:4322/veilgate
```

## Layout

```
packages/core              veilgate — the engine: chunk → regex → Jev → policy → vault
packages/policy            veilgate-policy — presets + YAML/JSON loader
packages/middleware-proxy  veilgate-proxy — gateway + Node HTTP handler
packages/middleware-vercel veilgate-ai-sdk — Vercel AI SDK middleware
packages/middleware-langchain veilgate-langchain — LangChain Runnable
apps/cli                   veilgate-cli — redact / bench, bin `veilgate`
site/                      Astro docs site (datasheet design)
examples/                  demo.mjs, serve.mjs
docs/slashforge/           this spec home
```

## How it fits together

- **Core** (`veilgate`) is pure decide+transform. Pipeline: chunk payload → local regex fast-path →
  Jev evaluation (post-regex spans only; mock by default) → priority-ordered policy engine →
  reversible vault → routed output.
- **Jev is the evaluator** (sees post-regex data), not the destination. The **destination cloud
  model** receives only `[REDACTED_*]` placeholders; a `REROUTE_LOCAL` span goes to a trusted local
  model in the clear.
- **Integrations** are thin adapters (one direction of dependency): redact inbound → call the
  wrapped model/destination → re-hydrate the reply. All fail closed.
- **Docs site** renders the markdown in `site/src/content/docs/**` through a bespoke datasheet design
  (`site/src/styles/site.css`, spine nav from `src/nav.ts`, remark/rehype pipeline).

## Known gaps / roadmap

- Live Jev path is not integration-tested (see constitution §10); rewrite `createLiveClient` with a
  contract test. Not yet built: MCP middleware adapter, Redis-backed vault, Python port. No git repo
  yet (scaffolded as plain files).
