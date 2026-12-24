---
name: add-middleware
description: Add a new framework integration adapter — use when wrapping a new runtime (an MCP interceptor, a new SDK, another HTTP framework) around the veilgate core
argument-hint: [framework-name]
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

## Before starting

Read `.claude/rules/middleware.md`, `.claude/rules/engine.md`, and the closest existing adapter
(`packages/middleware-langchain` for a Runnable-style wrap, `packages/middleware-vercel` for an SDK
middleware, `packages/middleware-proxy` for a request gateway).

## Steps

1. **Read the real framework types first** — open the installed package's types, do not code from
   memory (this is where adapters break). Add the framework as a **peerDependency**, its types as a
   devDependency.
2. Scaffold the package with the `add-package` skill (`veilgate-<framework>`, depends on `veilgate`).
3. Implement the wrap: redact the inbound payload/messages (one shared vault) → call the wrapped
   model/destination → `rehydrate` the result. Preserve the original message class/role; never mutate
   input.
4. **Fail closed:** a `BLOCK` throws `RedactionBlockedError` (model never called); any path that
   cannot inspect the payload (a stream) throws rather than passing content through un-redacted.
5. Export the factory (`withX` / `createXMiddleware` / `runXGateway`) from `src/index.ts`.
6. Tests first (`.claude/rules/testing.md`): inject a fake model/destination; assert the model sees
   only redacted content, the reply is re-hydrated, a block refuses, and a stream fails closed.

## Verify

- [ ] `tsc --noEmit` type-checks the adapter against the real framework types
- [ ] The wrapped model/destination is asserted to receive only the redacted payload
- [ ] A `BLOCK` and an un-inspectable stream both refuse (never a silent pass-through)
- [ ] `pnpm -r build && pnpm -r lint && pnpm -r test` green; a changeset added; a docs page added
      under `site/` and listed in `nav.ts`
