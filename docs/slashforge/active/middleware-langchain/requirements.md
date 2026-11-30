# jev-redact LangChain middleware — Requirements

## Goal
Build `packages/middleware-langchain` (`@typesafe-ai/jev-redact-langchain`): a LangChain Runnable that
redacts PII/secrets from chat messages before a model sees them and re-hydrates the model's reply — so
an LCEL chain gains redaction by wrapping its model.

## Problem
LangChain users compose chains like `prompt.pipe(model).pipe(parser)`; there's no way to insert
jev-redact without hand-rolling it. A composable `Runnable` that wraps a chat model — redact in,
re-hydrate out — is the idiomatic insertion point, but none exists.

## Behaviour
```ts
import { HumanMessage } from "@langchain/core/messages";
import { withRedaction } from "@typesafe-ai/jev-redact-langchain";
import { PRESETS } from "@typesafe-ai/jev-redact-policy";

const safeModel = withRedaction(chatModel, { policy: PRESETS["gdpr-strict"] });

const reply = await safeModel.invoke([new HumanMessage("My name is Alice Johnson.")]);
// the wrapped model received REDACTED messages; `reply.content` is re-hydrated for the caller
```

- `withRedaction(model, options)` returns a `Runnable` that, on `invoke`:
  1. coerces the input (a string or `BaseMessage[]`) to messages,
  2. redacts the text of every message via one `redact()` call (shared vault),
  3. if `blocked` → throws `RedactionBlockedError` (the model is never invoked),
  4. otherwise calls `model.invoke(redactedMessages)` and re-hydrates the reply's text.
- `redactMessages(messages, options)` is exported for direct use: returns
  `{ messages, vault, blocked, decisions }`.
- `options`: the same as `redact()` (`policy`, `mode` default `mock`, `jev`, `client`), plus
  `onReroute?: "redact" | "throw"` (default `redact`).
- Because the Runnable always redacts before invoking the model, streaming *through it* cannot bypass
  redaction (the model is called non-streaming inside) — no fail-closed guard needed here.

## Constraints & out of scope
- **In scope:** `withRedaction`, `redactMessages`, `RedactionBlockedError`, message text
  extraction/re-hydration, full unit tests against a fake chat model.
- **Out of scope:** streaming token-by-token re-hydration, tool-calling message redaction beyond text
  content, LangGraph-specific nodes, the MCP adapter. String and `BaseMessage[]` inputs are supported;
  `PromptValue` and other shapes are out of scope this cycle.
- Depends on `@typesafe-ai/jev-redact` (workspace) and `@langchain/core` (peer dependency; dev
  dependency here for types + tests). Node 22+, ESM, TS strict.
- The exact `@langchain/core` types (`BaseMessage.content` shape, `Runnable`/`RunnableLambda`, the chat
  model `invoke` signature, `AIMessage`) are **read from the installed package before implementing**.
- Tested entirely with a fake model and mock Jev — no real model, no API key.

## Success criteria
- `withRedaction(fakeModel).invoke([HumanMessage("My name is Alice Johnson.")])` calls the fake model
  with messages whose text no longer contains the name, and returns a reply whose content is
  re-hydrated to the original (fake model echoes a placeholder back).
- A credentials message throws `RedactionBlockedError` and the fake model's `invoke` is never called.
- `redactMessages` redacts both string content and `{type:"text"}` content-array parts, preserving
  non-text parts, without mutating the input.
- The returned value is a LangChain `Runnable` (type-checks against the installed `@langchain/core`).
- `pnpm -r lint && test && build` green across the workspace.
