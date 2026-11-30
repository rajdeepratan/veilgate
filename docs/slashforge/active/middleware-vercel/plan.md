# jev-redact Vercel AI SDK middleware — Plan

## Approach
Add `packages/middleware-vercel`. The middleware does all its work in `wrapGenerate`: it redacts the
text parts of `params.prompt` (one `redact()` call over a synthesized chat payload, so the vault is
shared and cross-part context is preserved), calls the wrapped model with the redacted prompt, and
re-hydrates the text of the result. Doing it in one stage keeps the vault local — no cross-stage state
sharing. **Before writing adapter code, Task 1 reads the installed `ai` types** to confirm:
`LanguageModelV2Middleware` / `wrapGenerate` signature, how to invoke the model with overridden params
(`model.doGenerate(options)` vs the provided `doGenerate`), the `LanguageModelV2Prompt` message/part
shapes, and the `doGenerate` result `content` shape.

## Tech stack
- `@typesafe-ai/jev-redact` (workspace:\*) — `redact`, `rehydrate`, types.
- `ai` (peer dependency; dev dependency here) — AI SDK v7 middleware + model types.
- vitest, tsup, tsc.

## Global constraints
- Node 22+, ESM, TS strict. (from requirements.md)
- Exact AI SDK v7 shapes are read from the installed package, not assumed. (from requirements.md)
- Tested with a fake `LanguageModelV2` + mock Jev — no real model, no key. (from requirements.md)
- Non-streaming only this cycle; `wrapStream` deferred. (from requirements.md)

## Files
- Create `packages/middleware-vercel/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}` (Task 1).
- Create `src/index.ts` — temp `VERSION` (Task 1), full surface (Task 4).
- Create `src/prompt.ts` — `redactPrompt(prompt, options)` + text-part extraction/rebuild (Task 2).
- Create `src/middleware.ts` — `createRedactionMiddleware`, `RedactionBlockedError` (Task 3).
- Tests under `test/*.test.ts`.

## Risks & edge cases
- **AI SDK type drift:** the whole adapter hinges on v7 shapes — mitigated by reading them first
  (Task 1) and type-checking against the installed `ai` (lint).
- **Changing params inside `wrapGenerate`:** invoke `model.doGenerate(redactedParams)` directly rather
  than the bound `doGenerate()`, so redaction and re-hydration live in one stage with a shared vault.
  Task 1 confirms this is the supported call.
- **System message content is a string; user/assistant content is a parts array** — both carry text;
  the extractor handles each. Non-text parts (files/images/tool calls) pass through untouched.
- **Blocked prompt:** throw `RedactionBlockedError` before calling the model (asserted: generate never runs).
- **Re-hydration target:** the result `content` text parts are re-hydrated with the prompt's vault.

## Test strategy
`redactPrompt` is unit-tested over hand-built prompts (single text, multi-part, multi-message,
non-text parts, blocked). The middleware is tested by calling `wrapGenerate` with a **fake
`LanguageModelV2`** that records the prompt it received and echoes a placeholder back: assert the model
saw redacted text and the returned text is re-hydrated; assert a credentials prompt throws and the
model is never called. `pnpm -r lint && test && build` is the gate.
