---
name: typescript
description: TypeScript / ESM conventions for the library packages
paths:
  - "packages/**/*.ts"
  - "apps/**/*.ts"
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

Strict ESM, Node 22+ — see `docs/slashforge/constitution.md` for the non-negotiables. Day-to-day:

- **Relative imports carry the `.js` extension**, even from a `.ts` source — the build emits ESM and
  Node resolves the real file. `import { redact } from "./redact.js"`, not `"./redact"`.

  ✓ Correct: `export { rehydrate, Vault } from "./vault/index.js";`

  ✗ Wrong: `export { rehydrate } from "./vault";`

- Each package's public surface is its `src/index.ts` — add a new export there (re-export from the
  module). Everything else is internal.
- Prefer `export type { ... }` for type-only exports so the emitted JS stays clean.
- `lint` is `tsc --noEmit` (there is no ESLint/Prettier) — types are the lint. Keep it green.
- No `any` on public signatures; model data with the `types.ts` interfaces (`Policy`, `PolicyRule`,
  `DetectorResult`, `RedactResult`, `JevConfig`).
- Errors fail **closed**: never `catch` and downgrade a decision to `ALLOW`. Throw a typed error
  (`GatewayBlockedError`, `RedactionBlockedError`) or force a safe fallback. See `engine.md`.
