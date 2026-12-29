# vercel-redaction-gap — Proof

Command for every `proven` row: `pnpm --filter veilgate-ai-sdk test` (101 passed), tests in
`packages/middleware-vercel/test/leaks.test.ts` and `tool-args.test.ts`.

| Criterion | Proof | Result | PR |
|---|---|---|---|
| Data in a text file, tool-call input or tool result does not reach the model | "redacts a base64 text file", "redacts tool-call inputs, at any depth", "redacts a json tool result" and siblings, through `wrapLanguageModel` | proven | |
| Image, PDF, file URL and unknown part each refuse; model never called | "refuses … without calling the model"; the SDK rejects an unknown part type itself, so that case is "redactPrompt refuses an unknown part" | proven | |
| `"allow"` forwards them unchanged and still redacts readable parts | "forwards unreadable content and still redacts the rest", "leaves … as it was" | proven | |
| A returned tool call carries originals, with quotes and backslashes | "a returned tool call carries the originals…", "a tool run sees originals while the model never does", `tool-args.test.ts` (known gaps listed in requirements.md) | proven | |
| Redacted numbers and sensitive object keys behave as described | "redacts a number…", "refuses … used as an object key", "a secret used as a key never reaches Jev" | proven | |
| The vault round-trips every value; the input is unchanged | "the vault restores every redacted value…", "the input is never mutated" | proven | |
| `packages/vercel.md` describes the behaviour and the option | `site/src/content/docs/packages/vercel.md`, "What is inspected" | read | |
| Minor changeset; build, lint and tests pass | `.changeset/inspect-all-prompt-content.md`; `pnpm -r build`, `lint`, `test` (210) and site build exit 0 | proven | |
| Reroute decisions refuse by default (a Jev failure only where the policy reroutes it) | "refuses by default when …", `onReroute: "redact"` forwards | proven | |
| An old placeholder never resolves to a new value | "an old placeholder in history…"; core "a placeholder already in the payload is never reused" (54 passed) | proven | |
