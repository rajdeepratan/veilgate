---
"veilgate-ai-sdk": minor
"veilgate": minor
---

`veilgate-ai-sdk`: redact tool-call inputs, tool results, reasoning, reasons, text and JSON files
and file names, and restore originals in returned tool calls. Previously only text parts were
redacted. A redacted number is restored as a number when the tool's input schema asks for one.

**Behaviour changes:**

- A `REROUTE_LOCAL` decision now refuses the request (`onReroute` defaults to `"throw"`). This
  covers a Jev failure only under policies that reroute it (not `soc2-secrets`).
  Set `onReroute: "redact"` for the old behaviour. In mock
  mode this refuses some ordinary phrases, such as "the capital of France".
- Content that cannot be read (images, PDFs, binary media, file URLs and references, unknown parts)
  now throws `UninspectableContentError`. Set `onUninspectable: "allow"` to forward it unchanged.
  Malformed parts and tool values with no JSON form are refused either way.
- Sensitive object keys refuse the request.
- The middleware is typed as `LanguageModelV4Middleware`, and `redactPrompt` takes and returns v4
  prompts. When a prompt is blocked, `redactPrompt` returns an empty `prompt`.

`veilgate`: a placeholder number already written in the payload is no longer reused for a new value.
