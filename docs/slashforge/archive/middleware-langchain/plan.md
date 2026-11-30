# jev-redact LangChain middleware — Plan

## Approach
Add `packages/middleware-langchain`. A `redactMessages` helper redacts the text of a `BaseMessage[]`
(one `redact()` call, shared vault). `withRedaction(model, options)` wraps a chat model in a
`RunnableLambda` that coerces input → redacts → invokes the model with redacted messages → re-hydrates
the reply. Task 1 reads the installed `@langchain/core` types before any adapter code.

## Tech stack
- `@typesafe-ai/jev-redact` (workspace:\*) — `redact`, `rehydrate`, types.
- `@langchain/core` (peer dependency; dev dependency here) — messages + runnables.
- vitest, tsup, tsc.

## Global constraints
- Node 22+, ESM, TS strict. (from requirements.md)
- Exact `@langchain/core` shapes are read from the installed package, not assumed. (from requirements.md)
- Tested with a fake chat model + mock Jev — no real model, no key. (from requirements.md)
- Non-streaming (`invoke`) only.

## Files
- Create `packages/middleware-langchain/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}` (Task 1).
- Create `src/index.ts` — temp `VERSION` (Task 1), full surface (Task 4).
- Create `src/messages.ts` — `redactMessages`, text extraction/rebuild + re-hydration helper (Task 2).
- Create `src/runnable.ts` — `withRedaction`, `RedactionBlockedError` (Task 3).
- Tests under `test/*.test.ts`.

## Risks & edge cases
- **LangChain type drift:** the adapter hinges on `@langchain/core` shapes — mitigated by reading them
  first (Task 1) and type-checking against the installed package (lint).
- **`content` is `string | MessageContentComplex[]`** — both carry text; the extractor handles each and
  passes non-text parts (images) through. Determined exactly in Task 1.
- **Input coercion:** a string becomes `[HumanMessage(string)]`; a `BaseMessage[]` is used as-is.
- **Re-hydration target:** the reply is an `AIMessage(Chunk)`; re-hydrate its text content with the vault.
- **Immutability:** build new message instances rather than mutating the caller's messages.
- **Blocked message:** throw `RedactionBlockedError` before calling the model.

## Test strategy
`redactMessages` is unit-tested over hand-built messages (string content, complex content, non-text
part, blocked, no-mutation). `withRedaction` is tested with a **fake chat model** whose `invoke`
records the messages it received and echoes a placeholder back: assert the model saw redacted text and
the reply is re-hydrated; assert a credentials message throws and `invoke` is never called.
`pnpm -r lint && test && build` is the gate.
