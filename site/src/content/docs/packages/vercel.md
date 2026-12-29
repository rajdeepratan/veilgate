---
title: Vercel AI SDK — veilgate-ai-sdk
description: Vercel AI SDK middleware that redacts PII and secrets from prompts, tool calls, tool results and text files, and fails closed on streams and content it cannot read.
---

<div class="pkgline"><span class="tag">peer · <b>ai</b> v7+</span></div>

`veilgate-ai-sdk` is a `LanguageModelV4Middleware` for the Vercel AI SDK.
**130 tests.**

```bash title="terminal"
npm install veilgate-ai-sdk
```

Peer dependency: `ai` (v7+).

## `createRedactionMiddleware(options?)`

```ts title="model.ts"
import { wrapLanguageModel } from "ai";
import { openai } from "@ai-sdk/openai";
import { createRedactionMiddleware } from "veilgate-ai-sdk";
import { PRESETS } from "veilgate-policy";

const model = wrapLanguageModel({
  model: openai("gpt-4o"),
  middleware: createRedactionMiddleware({ policy: PRESETS["gdpr-strict"] }),
});

// Prompts are redacted before they reach the provider.
await generateText({ model, prompt: "My name is Alice Johnson." });
```

The middleware redacts the prompt in `wrapGenerate` before the request reaches the provider, and
puts the originals back into the reply's text and tool-call arguments, so your tools run with real
values. Reasoning in the reply keeps its placeholders.

## What is inspected

| Content | Behaviour |
|---|---|
| System and text parts, reasoning | Redacted |
| Tool-call inputs, tool results, denial and approval reasons | Redacted, in their JSON form |
| Text and JSON files (`text/*`, `application/json`, `+json`), file names | Redacted |
| Images, PDFs, audio, other binary media, text that is not clean UTF-8, XML or YAML sent as `application/*` | Refused |
| File URLs, provider file references, custom or unknown parts | Refused |

A refusal throws `UninspectableContentError`, and the model is never called. To forward that
content unchanged and uninspected instead, set `onUninspectable: "allow"`. Everything readable is
still redacted, and a `BLOCK` still refuses the request. A tool value with no JSON form (binary
data, BigInt, cycles) is refused either way, because its keys cannot be checked.

Not inspected: `providerOptions`, tool definitions, tool names, call and approval ids, and media
types.

## Reroute decisions

A `REROUTE_LOCAL` decision means "keep this off the cloud", and a single-model middleware has no
local model to send it to. The request is refused with `RedactionBlockedError`. Set
`onReroute: "redact"` to forward it instead; rerouted text then goes out as it is.

:::caution[A Jev failure is not always refused]
When Jev fails in live mode, the prompt is refused only if the policy turns the fallback scores into
a reroute. `balanced`, `gdpr-strict` and `hipaa-safe-harbor` do. `soc2-secrets`, and custom policies
without a low-threshold rule, allow the text through.
:::

:::note[Mock mode is coarse]
The offline evaluator treats phrases shaped like "the capital of France" as identifying context, so
some ordinary prompts are refused in mock mode. Use live mode to judge real traffic.
:::

:::caution[Object keys are checked too]
Field names inside tool inputs and results get the same policy check as values. A key cannot be
replaced without changing the shape of the data, so a sensitive one refuses the whole request.
This includes ordinary field names that a policy flags, such as `password` or `patient`. When the
local regex matches a key, the `RedactionBlockedError` carries no `decisions`.
:::

A value written straight after an escaped line break inside a string that itself holds JSON, such as
`JSON.stringify` output returned as a `text` tool result, can be missed by the local regex. Return
objects as `json` results so their values are read directly.

A number that is redacted becomes a placeholder string. A tool call gets it back as a number when
the tool's input schema asks for a number or integer, not a string, and the conversion is exact.
Without such a schema it stays a string. A JSON object or array nested inside a string argument stays
valid too; other JSON-like text, such as JSON Lines, is treated as plain text.

Three gaps remain in the reply. A text part that holds JSON, such as structured output, can become
invalid when a restored value has quotes or backslashes. In tool-call arguments, a very large
integer loses precision next to a placeholder, and a placeholder written with `\u` escapes is not
restored.

:::caution[Streaming is fail-closed]
`wrapStream` throws an `Error` rather than let `streamText` send an unredacted prompt. Streaming
redaction-plus-re-hydration of a live token stream is not yet implemented, so the middleware
refuses the stream instead of leaking. Use `generateText` for redacted calls today.
:::

## `redactPrompt(prompt, options?)`

The lower-level helper the middleware uses — redact an AI SDK prompt directly:

```ts title="prompt.ts"
import { redactPrompt } from "veilgate-ai-sdk";

const { prompt, vault, blocked } = await redactPrompt(originalPrompt, { policy });
```

It takes `onUninspectable` as well. When `blocked` is `true`, `prompt` is empty.

## Exports

| Export | Purpose |
|---|---|
| `createRedactionMiddleware` | The `LanguageModelV4Middleware` factory |
| `RedactionBlockedError` | Thrown when a prompt is blocked |
| `UninspectableContentError` | A `RedactionBlockedError` for content that cannot be read; `parts` names the kinds |
| `redactPrompt` | Redact an AI SDK prompt directly |
