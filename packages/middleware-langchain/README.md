# veilgate-langchain

A [LangChain](https://js.langchain.com) Runnable that redacts PII/secrets from chat messages with
[`veilgate`](../core) before any model sees them, and re-hydrates the model's reply.
Composable in LCEL chains — wrap your model once.

## Install

```sh
npm install @langchain/core veilgate veilgate-langchain
```

## Use

```ts
import { HumanMessage } from "@langchain/core/messages";
import { withRedaction } from "veilgate-langchain";
import { PRESETS } from "veilgate-policy";

const safeModel = withRedaction(chatModel, { policy: PRESETS["gdpr-strict"] });

const reply = await safeModel.invoke([new HumanMessage("My name is Alice Johnson.")]);
// the wrapped model received REDACTED messages; `reply.content` is re-hydrated for you

// composes in a chain:
const chain = prompt.pipe(safeModel).pipe(outputParser);
```

String content and `{ type: "text" }` content-array parts are redacted; non-text parts (images) pass
through. A blocked message throws `RedactionBlockedError` and the model is never invoked. Message class
and role are preserved; the caller's messages are never mutated.

## Options

`withRedaction(model, options)` takes the same options as `redact()` — `policy`, `mode` (default
`"mock"`), `jev`, `client` — plus `onReroute?: "redact" | "throw"` (default `"redact"`).

`redactMessages(messages, options)` and `rehydrateMessage(message, vault)` are exported for direct use.

## Limitations

- **Non-streaming** (`invoke`) only; the Runnable always redacts before invoking the model, so nothing
  bypasses redaction. Token-by-token streaming re-hydration is a later release.
- Inputs: a `string` or a `BaseMessage[]`. Convert a `PromptValue` with `.toChatMessages()` first (an
  unsupported input throws a clear error).
- Works with the `@langchain/core` v0.3 message/runnable interfaces.

## Live mode

Pass `{ mode: "live", jev: { apiKey } }` (or set `TYPESAFE_API_KEY`); see the [core README](../core).
