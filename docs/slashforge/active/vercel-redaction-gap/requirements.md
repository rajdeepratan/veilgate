# Vercel redaction gap — Requirements

## Goal
No content in an AI SDK prompt reaches the model without being inspected, unless the app explicitly allows it.

## Problem
`veilgate-ai-sdk` redacts only text parts and string system content. Through the real
`wrapLanguageModel`, data in text files, tool-call inputs and tool results reaches the model unchanged.
A tool call the model returns is not re-hydrated, so the app's tool runs with a placeholder as its
argument. This breaks constitution §2 (fail closed) in a published package (0.1.1).

## Behaviour
- **Redacted:** system content, text parts, reasoning parts, tool-call inputs, tool results (text, JSON,
  error and content outputs), denial and approval reasons, text and JSON files, and file names.
- All of it goes through one `redact()` call with one vault. Structured values keep their key names,
  so the evaluator can see the key a value sits under.
- **Numbers** in structured values are inspected. A redacted number becomes a placeholder string.
- **Uninspectable content** (images, PDFs, audio, other binary media, file URLs and references,
  unrecognised part or output types) refuses the request with `UninspectableContentError`.
- `onUninspectable: "allow"` forwards that content unchanged. The default is `"throw"`.
- `UninspectableContentError` extends `RedactionBlockedError`.
- **Changed after review:** malformed messages and parts, and tool values with no JSON form, are refused
  even with `"allow"`, because readable text or keys inside them would go out unchecked.
- A `BLOCK` decision, or an object key that would itself be redacted, refuses the request even with
  `onUninspectable: "allow"`.
- **Reply:** text and tool-call arguments are re-hydrated, and the arguments stay valid JSON.
  Reasoning keeps its placeholders.
- The middleware is typed against the v4 middleware specification, which `ai` 7 passes to it.
- The input prompt is never mutated.

## Constraints & out of scope
- ~~No change to the core package.~~ Changed after review: core no longer reuses a placeholder number
  that is already written in the payload.
- Added after review: `onReroute` defaults to `"throw"`, so reroutes refuse. A Jev failure refuses only
  under policies that reroute it; `soc2-secrets` still lets the text through (core behaviour, follow-up).
- Known gap: the LangChain adapter does not pass `tool_calls` to core, so placeholders there are not
  reserved.
- Ships as a minor release (0.2.0, all six packages), because requests with images now fail by default.
- Out of scope: streaming (it stays refused), the LangChain and proxy adapters, email detection in the
  local regex, and `providerOptions`, which stays uninspected.
- **Added after review:** tool definitions, tool names, call and approval ids and media types are also
  uninspected.
- Tests are hermetic: mock mode or an injected client, and a fake model.

## Success criteria
- Through the real `wrapLanguageModel`, detectable data in a text file, a tool-call input and a tool
  result does not appear in the prompt the model receives.
- An image, a PDF, a file URL and an unknown part type each refuse the request, and the model is never
  called.
- With `onUninspectable: "allow"`, those are forwarded unchanged and the readable parts are still redacted.
- A returned tool call carries the original values, including ones containing quotes and backslashes.
- A redacted numeric value and a sensitive object key behave as described above.
- The vault round-trips every redacted value exactly, and the input prompt is unchanged.
- The docs page `packages/vercel.md` describes the new behaviour and the option.
- A minor changeset is included, and build, lint and tests pass.

## Tool-call arguments
Added 2026-12-29, after `test/tool-args.test.ts` found four gaps. Two are fixed:

- A redacted number goes back as a number when the tool's `inputSchema` allows number or integer
  and not string, and the conversion is exact.
- A value restored inside JSON nested in a string argument keeps it valid and keeps its layout.
  Only objects and arrays count: a quoted string, JSON Lines, or JSON embedded in prose or a code
  fence is treated as plain text.

Known gaps, none of which sends data to the model:

- A very large integer loses precision when the same arguments hold a placeholder.
- A placeholder the model writes with `\u` escapes is not restored.
- A reply text part that holds JSON can become invalid when a restored value has quotes.
- A `patternProperties` regex prone to backtracking can stall the reply, because the model chooses
  the keys it is run against.
- A number declared in one part of an `allOf` and only refined in another can come back as a string.
