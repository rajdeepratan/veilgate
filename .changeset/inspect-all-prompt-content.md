---
"veilgate-ai-sdk": minor
---

Redact tool-call inputs, tool results, reasoning, reasons, text and JSON files and file names, and
restore originals in returned tool calls. Previously only text parts were redacted.

**Behaviour change:** content that cannot be read (images, PDFs, binary media, file URLs and
references, unknown parts) now throws `UninspectableContentError`. Set
`onUninspectable: "allow"` to forward it unchanged. Sensitive object keys refuse the request.
The middleware is now typed as `LanguageModelV4Middleware`, and `redactPrompt` takes and returns
v4 prompts. When a prompt is blocked, `redactPrompt` returns an empty `prompt`. Malformed parts and
tool values with no JSON form are refused even with `"allow"`.
