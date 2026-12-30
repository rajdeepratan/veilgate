# Vercel redaction gap — Plan

## Approach
The adapter walks the v4 prompt, gathers every readable value and object key, and sends them through
one `redact()` call. Unreadable content refuses the request. The reply's tool-call arguments are
re-hydrated.

## Global constraints
- No change to `packages/core`, except placeholder numbering (added after review).
- Default `onUninspectable` is `"throw"`; `BLOCK` and sensitive keys refuse even with `"allow"`.
- Stripped secrets never reach Jev (constitution §3). Tests are hermetic.
- `ai` `^7`; minor changeset.

## Design
- **Options considered** — (a) one `redact()` call over all collected values: one vault, no core change.
  (b) Serialise each tool value and redact the string: breaks JSON when a whole span is replaced.
  (c) Structured walking in core: widens the change to every package.
- **Decision** — (a).
- **Payload** — `format: "json"`, `{ items: [{ [key]: value }] }`, so key names stay as context. One
  string per item, so span `s<i>` is item `i`.
- **Keys** — each distinct object key is also an item and gets the full policy check (user's choice at
  planning). A changed key refuses the request. A key matching `scanText` refuses before `redact()`,
  so it never reaches Jev.
- **Interfaces** — `redactPrompt(prompt, options: RedactOptions & { onUninspectable?: "throw" | "allow" })`;
  `UninspectableContentError extends RedactionBlockedError` with `parts: string[]` (part types only);
  `collect(prompt)`; `rehydrateContent(content, vault)`.

## Files (`packages/middleware-vercel`)
- Create `src/errors.ts` — both error classes.
- Create `src/collect.ts` — copies the prompt; returns slots, keys and unreadable parts.
- Create `src/reply.ts` — re-hydrates reply text and tool-call arguments.
- Modify `src/prompt.ts`, `src/middleware.ts`, `src/index.ts`.
- Create `test/leaks.test.ts`; modify `test/prompt.test.ts`.
- Docs: `site/src/content/docs/packages/vercel.md`, test counts, changeset, `.claude/rules/middleware.md`.

## Risks & edge cases
- Field names such as `password`, `ssn` or `patient` refuse or block a request. Documented.
- `structuredClone` cannot copy a `URL`, so the adapter copies arrays and plain objects itself.
- Base64 text files that are not clean UTF-8, or contain NUL, count as unreadable.
- Redacting reasoning history could break a provider signature, only when it holds detected data.

## Test strategy
Tests go through the real `wrapLanguageModel` with a fake v4 model in mock mode, using SSN-shaped
values (the local regex detects them) and key names that the mock does not flag.

`test/tool-args.test.ts`, added after the PR opened, covers tool-call arguments in both directions.
It calls `rehydrateContent` with a hand-filled vault for the edge cases, and runs one tool loop
through `generateText`.
