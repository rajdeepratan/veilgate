<!-- generated_by: slashforge@5.3.1 generated_at: 2026-11-28T19:29:14Z -->

# Veilgate

A PII/DLP redaction firewall for LLM pipelines, built on TypeSafe AI's Jev model. A pnpm/TypeScript
library monorepo (six packages) plus an Astro docs site in `site/`.

## Agent Orchestration

| When the user says... | Invoke |
|---|---|
| "investigate", "does this bug exist?", "reproduce this", "root-cause" | `/slashforge-investigate` |
| "build", "add a feature", "add a package", "change X", "fix Y" | `/slashforge-code` |
| "small change", "tiny fix", "one-liner" | `/slashforge-code -quick` |
| "run the checks", "lint/test/build" | `/run-checks` |
| "check consistency", "does everything agree?", "is the repo consistent?" | `consistency-check` skill |
| work on the Astro docs site in `site/` | `docs-developer` (see `site/CLAUDE.md`) |
| core / policy / middleware / CLI package work (mid-task) | `library-developer` agent |
| "write tests", "add coverage" (mid-task) | `test-writer` agent |
| "fix a bug", "debug" (mid-task) | `debugger` agent |
| "review", "check the code" (mid-task) | `code-reviewer` agent |
| "push", "create a PR", "branch", "git init" (mid-task) | `git` agent |
| anything else | `developer` agent |

## Project References

| Type | File |
|---|---|
| Rule | `.claude/rules/git.md` |
| Rule | `.claude/rules/typescript.md` |
| Rule | `.claude/rules/packages.md` |
| Rule | `.claude/rules/engine.md` |
| Rule | `.claude/rules/middleware.md` |
| Rule | `.claude/rules/testing.md` |
| Skill | `.claude/skills/add-package/SKILL.md` |
| Skill | `.claude/skills/add-middleware/SKILL.md` |
| Skill | `.claude/skills/consistency-check/SKILL.md` |
| Command | `.claude/commands/run-checks.md` |
| Agent | `.claude/agents/developer.md` |
| Agent | `.claude/agents/library-developer.md` |
| Agent | `.claude/agents/test-writer.md` |
| Agent | `.claude/agents/debugger.md` |
| Agent | `.claude/agents/code-reviewer.md` |
| Agent | `.claude/agents/git.md` |
| Spec | `docs/slashforge/constitution.md` (non-negotiables) |
| Spec | `docs/slashforge/architecture.md`, `docs/slashforge/status.md` |

The Astro docs site has its own setup — see `site/CLAUDE.md`, `site/.claude/rules/docs-site.md`,
`site/.claude/skills/add-docs-page/`, and `site/.claude/agents/docs-developer.md`.

## Overview

Veilgate sits between an app and a cloud model: it strips PII and secrets out of every outbound
payload (regex fast-path + the Jev calibrated model), decides per span whether to allow / redact /
reroute-local / block, then re-hydrates the model's reply. Mock-first — runs deterministically with
no API key. Audience: backend/platform/AI engineers integrating a redaction firewall.

## Tech Stack

| Concern | Choice |
|---|---|
| Language / runtime | TypeScript, strict ESM, Node 22+ |
| Monorepo | pnpm workspace (`packages/*`, `apps/*`) |
| Build / test / lint | tsup · vitest · `tsc --noEmit` |
| External dep | `@typesafe-ai/sdk` (Jev) |
| Docs site | Astro 7 (`site/`), Marker + Material You design (Martian Mono · Mona Sans · Kalam) |

## Commands

```bash
pnpm install        # link the workspace
pnpm -r build       # build every package (tsup)
pnpm -r test        # test every package (vitest) — 113 tests
pnpm -r lint        # type-check every package (tsc --noEmit)
pnpm demo           # build + run examples/demo.mjs
cd site && npm run dev   # docs site → http://localhost:4322/veilgate
```

## Structure

```
packages/core              veilgate — engine: chunk → regex → Jev → policy → vault
packages/policy            veilgate-policy — presets + YAML/JSON loader
packages/middleware-proxy  veilgate-proxy — gateway + Node HTTP handler
packages/middleware-vercel veilgate-ai-sdk — Vercel AI SDK middleware
packages/middleware-langchain veilgate-langchain — LangChain Runnable
apps/cli                   veilgate-cli — redact / bench, bin `veilgate`
site/                      Astro docs site (own .claude/ + CLAUDE.md)
docs/slashforge/           constitution · architecture · status · active/ · archive/
```

## Architecture (summary)

One pure **core engine** wrapped in thin **integrations**, one direction of dependency. The core is
a trust boundary: Jev (the evaluator) sees only the post-regex payload; the destination cloud model
sees only `[REDACTED_*]` placeholders; the vault makes every redaction reversible. Full detail in
`docs/slashforge/architecture.md`.

## Non-negotiable rules (see `docs/slashforge/constitution.md`)

- The core never calls a destination and never throws on a block (`blocked` flag) — `.claude/rules/engine.md`
- Fail closed — a Jev error / missing handler / un-inspectable stream never becomes a silent `ALLOW`
- Jev receives only the post-regex payload (stripped secrets never transmitted)
- Redaction is reversible and exact; policy resolves by priority (`BLOCK > REDACT > REROUTE > ALLOW`)
- Config, not constants (model/price/thresholds injected)
- Mock-first and hermetic tests (no real network, no spawning) — `.claude/rules/testing.md`
- Strict ESM, Node 22+, strict TS (`.js` import specifiers), test-first — `.claude/rules/typescript.md`
- One concern per package; core depends on nothing internal — `.claude/rules/packages.md`
- Presets are tunable starting points, not certified; the live Jev path is unverified

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
