---
name: consistency-check
description: Verify the repo is internally consistent — code vs docs vs README vs the docs site. Run before finishing any change that touches a public API, a count, the docs, or the README, and whenever asked to "check consistency".
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

The source of truth is **the code**. The README (`README.md`), the docs site
(`site/src/content/docs/**` + `site/src/pages/index.astro`), and the spec home
(`docs/slashforge/`) must agree with it and with each other. Run these checks and fix any
mismatch at its source. Report each check as pass/fail with the evidence.

## Before starting

Read `docs/slashforge/constitution.md` (the invariants) and `.claude/rules/`. Most checks are a
grep or a command — run them, don't eyeball.

## 1. Facts match the code

- **Test counts.** `pnpm -r test` → core 54 · policy 19 · proxy 10 · ai-sdk 130 · langchain 11 ·
  cli 15 = **239**. The README packages table, the docs package stamps (`site/src/nav.ts` `tests`),
  the docs package pages ("**N tests.**"), the home "Ordering information" table, and
  `docs/slashforge/status.md` must all cite the same numbers. If a count changed, update every surface.
- **Package names.** `node -e "..."` each `package.json` `name` must match the README table and the
  spine labels. Check: `grep -rn "veilgate-" README.md site/src/nav.ts`.
- **Detectors / actions / presets.** The 5 detector names, the 4 actions and the priority
  (`BLOCK > REDACT_AND_FORWARD > REROUTE_LOCAL > ALLOW`, from `ACTION_PRIORITY` in
  `packages/core/src/types.ts`), and the 4 preset names must match the policy-model page, the README,
  and `veilgate-policy`.
- **Jev config.** `DEFAULT_JEV_CONFIG` in `packages/core/src/jev/adapter.ts` (model `jev-latest`,
  `inputPricePerMTok: 0.042`) must match any default the README/docs state. An example may pin a
  specific model version.
- **Node floor.** Root `package.json` `engines.node` (`>=22`) vs every "Node 22+" claim.

## 2. Cross-surface consistency

- **One GitHub URL.** `grep -rnoE "github.com/[A-Za-z0-9-]+/veilgate" . | grep -v node_modules` must
  show **only** `rajdeepratan/veilgate` — never the placeholder `veilgate/veilgate`.
- **Trust boundary framing is accurate.** Jev (the evaluator) sees the **post-regex** payload; the
  **destination cloud model** is what only ever sees `[REDACTED_*]`. Flag any copy that says the
  model "never sees" data in a way that conflates Jev with the destination, or that implies data
  "never crosses your boundary" in live mode. (README Architecture, `reference/architecture.md`,
  `guides/introduction.md`, `guides/pipeline.md`.)
- **Jev figures attributed.** Wherever the latency/throughput numbers (70–200ms, "20+ checks",
  "no schema drift") appear, they must be marked as **TypeSafe's figures for Jev**, not benchmarks of
  this library. (README, home Specifications fig, intro Why-Jev.)
- **Honest limits present.** Presets are "tunable, not certified" in the README and the relevant
  docs pages (`constitution.md` §9).
- **Live path status.** The live Jev path is verified against the SDK (`constitution.md` §10). Flag
  any current copy that still calls it unverified; changelog history stays as written.

## 3. Docs site integrity

- **Dynamic page total.** `grep -rn "/ 12\|/ 13\|/ [0-9]" site/src/layouts/DocsLayout.astro` — the
  total must be `{FLAT.length}`, never a hardcoded number.
- **No orphan pages / dangling nav.** Every `site/src/content/docs/**/*.md` slug is in
  `site/src/nav.ts`, and every `nav.ts` slug has a file. Compare the two lists.
- **Build clean.** `cd site && npm run build` exits 0 and indexes all pages. If `astro.config.mjs`
  or a plugin changed, note that the dev server must be **restarted** (not hot-reloaded).

## 4. README + assets

- README asset links resolve and are valid XML:
  `for f in docs/assets/*.svg; do xmllint --noout "$f"; done` and
  `grep -oE "docs/assets/[a-z]+\.svg" README.md` — each must exist.
- The README's package table, commands, and API names match the code (spot-check exports in each
  `src/index.ts`).

## 5. Invariants still hold

- `pnpm -r test` green — in particular the fail-closed and post-regex-to-Jev regression tests in
  `packages/core/test/` (constitution §2–§3). A change that weakens either is a consistency failure,
  not just a test failure.

## Verify

- [ ] Every count/name/figure in the README and docs traces to the code
- [ ] One GitHub URL; trust-boundary framing accurate; Jev figures attributed; honest limits present
- [ ] Docs site builds; no orphan pages; page total is dynamic
- [ ] README SVGs valid and linked; `pnpm -r test` green (incl. the fail-closed regressions)
