# veilgate-ai-sdk

A [Vercel AI SDK](https://ai-sdk.dev) middleware that redacts PII/secrets from prompts with
[`veilgate`](../core) before any model sees them, and re-hydrates the model's response
for the caller. Wrap your model once; your call sites don't change.

## Install

```sh
npm install ai veilgate veilgate-ai-sdk
```

## Use

```ts
import { generateText, wrapLanguageModel } from "ai";
import { createRedactionMiddleware } from "veilgate-ai-sdk";
import { PRESETS } from "veilgate-policy";

const safeModel = wrapLanguageModel({
  model: yourModel,
  middleware: createRedactionMiddleware({ policy: PRESETS["gdpr-strict"] }),
});

const { text } = await generateText({
  model: safeModel,
  prompt: "My name is Alice Johnson.",
});
// the underlying model received the REDACTED prompt; `text` is re-hydrated for you
```

Every text part of the prompt (across system/user/assistant messages) is redacted in one pass;
non-text parts (files, tool calls, reasoning) pass through untouched. A blocked prompt throws
`RedactionBlockedError` and the model is never called.

## Options

`createRedactionMiddleware(options)` takes the same options as `redact()` — `policy`, `mode`
(default `"mock"`), `jev`, `client` — plus:

| Option | Values | Default | Meaning |
|--------|--------|---------|---------|
| `onReroute` | `"redact"` \| `"throw"` | `"redact"` | what a `REROUTE_LOCAL` decision does (there is no second model here) |

## Limitations

- **Non-streaming only.** `wrapGenerate` is implemented; `wrapStream` **fails closed** — a streamed
  call throws rather than silently sending an un-redacted prompt to the model. Streaming redaction
  (handling placeholders that split across chunks) is a later release. Use `generateText`.
- Works with the AI SDK v7 `LanguageModelV2` middleware interface.

## Live mode

Pass `{ mode: "live", jev: { apiKey } }` (or set `TYPESAFE_API_KEY`) to use real Jev evaluation; see
the [core README](../core) note on the live path.
