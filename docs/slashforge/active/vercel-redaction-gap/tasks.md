# Vercel redaction gap — Tasks

Test file for tasks 1-4: `packages/middleware-vercel/test/leaks.test.ts`.
Run: `pnpm --filter veilgate-ai-sdk test`.

## Task 1: redact every readable value
Files: create `src/collect.ts`, `test/leaks.test.ts`; modify `src/prompt.ts`
Produces: `collect(prompt) => { prompt, slots, keys, unreadable }`

- [x] Step 1: failing tests: an SSN in a tool-call input, tool result (json, text, error, content, denied), reasoning, approval reason and as a number never reaches the model
- [x] Step 2: run, confirm they FAIL
- [x] Step 3: implement `collect` and use it in `redactPrompt`
- [x] Step 4: run, confirm they PASS
- [x] Step 5: commit

## Task 2: files and uninspectable content
Files: modify `src/collect.ts`, `src/prompt.ts`, `test/prompt.test.ts`; create `src/errors.ts`
Consumes: `collect`
Produces: `UninspectableContentError`, option `onUninspectable`

- [x] Step 1: failing tests: text/JSON file (string and bytes) and file name redacted; image, PDF, URL, reference, custom and unknown part refuse without calling the model; `"allow"` forwards them unchanged
- [x] Step 2: run, confirm they FAIL
- [x] Step 3: implement
- [x] Step 4: run, confirm they PASS
- [x] Step 5: commit

## Task 3: sensitive object keys
Consumes: `collect().keys`

- [x] Step 1: failing tests: a name or SSN used as a key refuses the request; an SSN key never reaches an injected Jev client
- [x] Step 2: run, confirm they FAIL
- [x] Step 3: implement
- [x] Step 4: run, confirm they PASS
- [x] Step 5: commit

## Task 4: re-hydrate the reply, v4 types
Files: create `src/reply.ts`; modify `src/middleware.ts`, `src/index.ts`
Produces: `rehydrateContent(content, vault)`

- [x] Step 1: failing tests: a returned tool call carries originals, including quotes and backslashes; a multi-step tool run stays redacted
- [x] Step 2: run, confirm they FAIL
- [x] Step 3: implement; type the middleware as `LanguageModelV4Middleware`
- [x] Step 4: run, confirm they PASS
- [x] Step 5: commit

## Task 5: docs and release notes
- [x] Step 1: update `vercel.md`, README, test counts, `.claude/rules/middleware.md`; add the minor changeset
- [x] Step 2: build, lint, test, docs build
- [x] Step 3: commit

## Task 6: decisions taken after review
- [x] Step 1: `onReroute` defaults to `"throw"` (test first)
- [x] Step 2: core skips placeholder numbers already in the payload (test first)

## Task 7: tool-call argument tests
Files: create `test/tool-args.test.ts`. No source change, so there is no red-to-green step.

- [x] Step 1: write tests for arguments in the prompt and in the reply
- [x] Step 2: confirm the escaping tests fail against a naive restore
- [x] Step 3: record the four gaps as `test.fails`, in the requirements and in the docs

## Task 8: restore numbers and nested JSON in tool-call arguments
Files: modify `src/reply.ts`, `src/middleware.ts`, `test/tool-args.test.ts`
Produces: `rehydrateContent(content, vault, tools?)`

- [x] Step 1: failing tests for schema-typed numbers and nested JSON
- [x] Step 2: run, confirm they FAIL
- [x] Step 3: implement
- [x] Step 4: run, confirm they PASS
