# Vercel redaction gap — Tasks

Test file for tasks 1-4: `packages/middleware-vercel/test/leaks.test.ts`.
Run: `pnpm --filter veilgate-ai-sdk test`.

## Task 1: redact every readable value
Files: create `src/collect.ts`, `test/leaks.test.ts`; modify `src/prompt.ts`
Produces: `collect(prompt) => { prompt, slots, keys, unreadable }`

- [ ] Step 1: failing tests: an SSN in a tool-call input, tool result (json, text, error, content, denied), reasoning, approval reason and as a number never reaches the model
- [ ] Step 2: run, confirm they FAIL
- [ ] Step 3: implement `collect` and use it in `redactPrompt`
- [ ] Step 4: run, confirm they PASS
- [ ] Step 5: commit

## Task 2: files and uninspectable content
Files: modify `src/collect.ts`, `src/prompt.ts`, `test/prompt.test.ts`; create `src/errors.ts`
Consumes: `collect`
Produces: `UninspectableContentError`, option `onUninspectable`

- [ ] Step 1: failing tests: text/JSON file (string and bytes) and file name redacted; image, PDF, URL, reference, custom and unknown part refuse without calling the model; `"allow"` forwards them unchanged
- [ ] Step 2: run, confirm they FAIL
- [ ] Step 3: implement
- [ ] Step 4: run, confirm they PASS
- [ ] Step 5: commit

## Task 3: sensitive object keys
Consumes: `collect().keys`

- [ ] Step 1: failing tests: a name or SSN used as a key refuses the request; an SSN key never reaches an injected Jev client
- [ ] Step 2: run, confirm they FAIL
- [ ] Step 3: implement
- [ ] Step 4: run, confirm they PASS
- [ ] Step 5: commit

## Task 4: re-hydrate the reply, v4 types
Files: create `src/reply.ts`; modify `src/middleware.ts`, `src/index.ts`
Produces: `rehydrateContent(content, vault)`

- [ ] Step 1: failing tests: a returned tool call carries originals, including quotes and backslashes; a multi-step tool run stays redacted
- [ ] Step 2: run, confirm they FAIL
- [ ] Step 3: implement; type the middleware as `LanguageModelV4Middleware`
- [ ] Step 4: run, confirm they PASS
- [ ] Step 5: commit

## Task 5: docs and release notes
- [ ] Step 1: update `vercel.md`, README, test counts, `.claude/rules/middleware.md`; add the minor changeset
- [ ] Step 2: build, lint, test, docs build
- [ ] Step 3: commit
