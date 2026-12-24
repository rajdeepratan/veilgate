---
name: middleware
description: Conventions for the framework integration adapters (proxy / ai-sdk / langchain)
paths:
  - "packages/middleware-*/**/*.ts"
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

The middleware packages are **thin adapters** — they translate one runtime's request shape, then
delegate the decision to `veilgate`. They add nothing to the redaction logic.

## Read the real framework types first

Before writing or changing an adapter, read the installed framework's actual types — do not code
against remembered APIs. These were real bugs avoided during the build:

- `veilgate-ai-sdk`: `ai` v7 (`@ai-sdk/provider` v4) — `wrapGenerate` receives `{ doGenerate, doStream, params,
  model }`; the prompt is messages with text, file, reasoning and tool parts; a result is `content: Array<{type,...}>`.
- `veilgate-langchain`: `@langchain/core` v0.3 — `MessageContent = string | MessageContentComplex[]`,
  `{type:'text',text}` parts, compose with `RunnableLambda.from`.

`lint` (`tsc --noEmit`) type-checks the adapter against them — keep it green.

## The wrap pattern

- Redact inbound messages/prompt (one shared vault) → call the wrapped model → `rehydrate` the
  result. Preserve the original message class/role; never mutate the input.
- A `BLOCK` throws `RedactionBlockedError` (the model is never called).

## Fail-closed on streams

- `wrapStream` / any path that cannot inspect the payload **throws** rather than passing content
  through un-redacted — a stream must never silently bypass redaction. See `engine.md` and
  `docs/slashforge/constitution.md`.

## No web-framework runtime dep

- `veilgate-proxy` ships a dependency-free Node `http` handler (`createHttpHandler`): 200 / 403
  (block) / 413 (over `maxBodyBytes`, default 1 MiB) / 500. Do not add Express/Fastify as a runtime dep.
