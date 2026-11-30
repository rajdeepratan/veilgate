# jev-redact Vercel AI SDK middleware — Requirements

## Goal
Build `packages/middleware-vercel` (`@typesafe-ai/jev-redact-ai-sdk`): a drop-in Vercel AI SDK
`LanguageModelV2Middleware` that redacts PII/secrets from the prompt before it reaches any model and
re-hydrates the model's response — so existing AI SDK code gains redaction by wrapping its model.

## Problem
Teams already on the Vercel AI SDK call `generateText({ model, prompt })` directly; there's no way to
insert jev-redact without rewriting those call sites. The AI SDK's middleware contract
(`wrapLanguageModel({ model, middleware })`) is the idiomatic insertion point, but no adapter maps
our `redact()`/`rehydrate()` onto it.

## Behaviour
```ts
import { wrapLanguageModel } from "ai";
import { createRedactionMiddleware } from "@typesafe-ai/jev-redact-ai-sdk";
import { PRESETS } from "@typesafe-ai/jev-redact-policy";

const safeModel = wrapLanguageModel({
  model: anyModel,                                   // the user's real model
  middleware: createRedactionMiddleware({ policy: PRESETS["gdpr-strict"] }),
});

const { text } = await generateText({ model: safeModel, prompt: "My name is Alice Johnson." });
// the wrapped model received the REDACTED prompt; `text` is re-hydrated for the caller
```

- `createRedactionMiddleware(options)` returns a `LanguageModelV2Middleware` whose `wrapGenerate`:
  1. extracts the text parts of the incoming prompt, runs one `redact()` across them,
  2. if `blocked` → throws `RedactionBlockedError` (the model is never called),
  3. otherwise calls the wrapped model with the **redacted** prompt,
  4. re-hydrates the text parts of the model's result before returning it.
- `options`: `policy?`, `mode?` (default `mock`), `jev?`, `client?` (same as `redact`), and an optional
  `onReroute?: "redact" | "throw"` controlling what a REROUTE_LOCAL decision does in a single-model
  middleware (default `redact` — treat it as redact-and-forward, since there is no second model here).
- The exact AI SDK v7 types (`LanguageModelV2Middleware`, the prompt message/part shapes, the
  `wrapGenerate` signature and its result `content` shape) are **read from the installed `ai` package
  before implementing** — not assumed.

## Constraints & out of scope
- **In scope:** `createRedactionMiddleware`, `RedactionBlockedError`, prompt-text extraction +
  re-hydration helpers, full unit tests against a fake `LanguageModelV2`.
- **Out of scope:** streaming (`wrapStream`) — placeholder spans can split across chunks; it earns its
  own cycle. Also out: embeddings, image parts, LangChain/MCP adapters.
- Depends on `@typesafe-ai/jev-redact` (workspace) and `ai` (peer dependency — the consumer brings it;
  dev dependency here for types + tests). Node 22+, ESM, TS strict.
- Tested entirely with a fake model and mock Jev — no real model, no API key.

## Success criteria
- Wrapping a fake model, `wrapGenerate` sends the model a prompt whose text no longer contains a
  name/secret (asserted by capturing what the fake model received) and returns text re-hydrated to the
  original (asserted via a model that echoes a placeholder back).
- A credentials prompt throws `RedactionBlockedError` and the fake model's generate is never called.
- Multi-part / multi-message prompts have every text part redacted; non-text parts pass through
  unchanged.
- The returned object is a valid `LanguageModelV2Middleware` (type-checks against the installed `ai`).
- `pnpm -r lint && test && build` green across the workspace.
