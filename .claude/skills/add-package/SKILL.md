---
name: add-package
description: Scaffold a new veilgate workspace package — use when adding a new library package under packages/ (e.g. a new vault backend, a new policy source)
argument-hint: [package-dir-name]
generated_by: slashforge@5.3.1
generated_at: 2026-11-28T19:29:14Z
---

## Before starting

Read `.claude/rules/packages.md` and `.claude/rules/typescript.md`. Copy the shape of an existing
package (`packages/policy` is the simplest that depends on core).

## Steps

1. Create `packages/<name>/` with `src/index.ts`, `test/`, `package.json`, `tsup.config.ts` (copy
   an existing one), `tsconfig.json`.
2. `package.json`: `"name": "veilgate-<name>"` (unscoped), `"type": "module"`, `"exports"` → `dist/`,
   `"version": "0.1.0"`, scripts `test: vitest run`, `build: tsup`, `lint: tsc --noEmit`.
3. Dependencies: `"veilgate": "workspace:*"` for a core consumer. Framework deps go in
   `peerDependencies`, not `dependencies` (see `packages.md`). **Never** make core depend back.
4. `src/index.ts` is the public surface — export the new API with `.js`-suffixed re-exports and
   `export const VERSION = "0.1.0";`.
5. Write the failing test first in `test/` (vitest), inject any IO/client — see
   `.claude/rules/testing.md`. Watch it fail, then implement, watch it pass.
6. `pnpm install` at the root to link the workspace, then `pnpm -r build && pnpm -r test`.
7. If it is a user-facing package, add a docs page with the `add-docs-page` skill and list it in
   `site/src/nav.ts`.

## Verify

- [ ] `pnpm -r lint` (tsc) is green — imports use `.js` specifiers
- [ ] `pnpm -r build` emits `dist/` for the new package
- [ ] `pnpm -r test` passes, including the new package's tests
- [ ] No new back-edge: `veilgate` (core) still depends on nothing internal
