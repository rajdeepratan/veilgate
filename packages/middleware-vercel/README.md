# veilgate-ai-sdk

A [Vercel AI SDK](https://ai-sdk.dev) middleware that redacts PII/secrets from prompts with
[`veilgate`](../core) before the model sees them, and re-hydrates the reply for the caller. Wrap your
model once; your call sites don't change.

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

## What is inspected

- **Redacted:** system and text parts, reasoning, tool-call inputs, tool results, denial and approval
  reasons, text and JSON files, file names. The reply's text and tool-call arguments are re-hydrated.
- **Refused** with `UninspectableContentError`: images, PDFs, other binary media, non-UTF-8 text, file URLs and
  references, custom and unknown parts.
- **Refused** with `RedactionBlockedError`: a `BLOCK` decision, or a sensitive object key.
- **Not inspected:** `providerOptions`, tool definitions, tool names, call and approval ids, and
  media types.

## Options

`createRedactionMiddleware(options)` takes the same options as `redact()` — `policy`, `mode`
(default `"mock"`), `jev`, `client` — plus:

| Option | Values | Default | Meaning |
|--------|--------|---------|---------|
| `onUninspectable` | `"throw"` \| `"allow"` | `"throw"` | what unreadable content does; `"allow"` forwards it unchanged and uninspected. A tool value with no JSON form (binary data, BigInt, cycles) is refused either way |
| `onReroute` | `"throw"` \| `"redact"` | `"throw"` | what a `REROUTE_LOCAL` decision does (there is no second model here). `"throw"` refuses the request; `"redact"` forwards it with rerouted text **as it is**. A Jev failure in live mode is refused only if your policy reroutes it: `soc2-secrets` and narrow custom policies do not |

## Limitations

- **Non-streaming only.** `wrapStream` **fails closed**: a streamed call throws rather than sending
  an unredacted prompt. Use `generateText`.
- Works with the AI SDK v7 (`LanguageModelV4Middleware`) interface.
- A redacted number goes back to a tool as a number only when the tool's input schema asks for a
  number or integer, not a string.
- Known gaps in the reply: a text part that holds JSON can become invalid when a restored value has
  quotes or backslashes; in tool-call arguments, a very large integer loses precision next to a
  placeholder, and a placeholder written with `\u` escapes is not restored.

## Live mode

Pass `{ mode: "live", jev: { apiKey } }` (or set `TYPESAFE_API_KEY`) to use real Jev evaluation; see
the [core README](../core) note on the live path.
