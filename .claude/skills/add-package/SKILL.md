---
name: add-package
description: Scaffold a new veilgate workspace package — use when adding a new library package under packages/ (e.g. a new vault backend, a new policy source)
argument-hint: [package-dir-name]
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

## Before starting

Read `.claude/rules/packages.md` and `.claude/rules/typescript.md`. Copy the shape of an existing
package (`packages/policy` is the simplest that depends on core).

## Steps

1. Create `packages/<name>/` with `src/index.ts`, `test/`, `package.json`, `tsup.config.ts` (copy
   an existing one), `tsconfig.json`.
2. `package.json`: `"name": "veilgate-<name>"` (unscoped), `"type": "module"`, `"exports"` → `dist/`,
   `"version"` equal to the other packages' current version, a `repository` block with `directory`
   (npm provenance needs it), scripts `test: vitest run`, `build: tsup`, `lint: tsc --noEmit`.
   Add the name to the `fixed` group in `.changeset/config.json`.
3. Dependencies: `"veilgate": "workspace:*"` for a core consumer. Framework deps go in
   `peerDependencies`, not `dependencies` (see `packages.md`). **Never** make core depend back.
4. `src/index.ts` is the public surface — export the new API with `.js`-suffixed re-exports and
   `export const VERSION` set to the same version. `scripts/sync-version.mjs` keeps it current at
   release time, and the smoke test checks it against `package.json`.
5. Write the failing test first in `test/` (vitest), inject any IO/client — see
   `.claude/rules/testing.md`. Watch it fail, then implement, watch it pass.
6. `pnpm install` at the root to link the workspace, then `pnpm -r build && pnpm -r test`.
7. If it is a user-facing package, add a docs page with the `add-docs-page` skill and list it in
   `site/src/nav.ts`.
8. Add a changeset (`pnpm changeset`).

## Verify

- [ ] `pnpm -r lint` (tsc) is green — imports use `.js` specifiers
- [ ] `pnpm -r build` emits `dist/` for the new package
- [ ] `pnpm -r test` passes, including the new package's tests
- [ ] No new back-edge: `veilgate` (core) still depends on nothing internal
