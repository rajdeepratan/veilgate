# jev-redact Vercel AI SDK middleware — Tasks

Execution: task-by-task TDD (red → green). No git (carried); commit steps N/A. One Phase 6 verify +
Phase 7 review at the end.

---

## Task 1: Scaffold + read the real AI SDK types
Files: create `packages/middleware-vercel/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`,
`src/index.ts` (temp `export const VERSION = "0.1.0";`), `test/smoke.test.ts`.
Produces: a buildable package with `ai` installed, and a confirmed note of the v7 shapes used by Tasks 2–3.

- [x] Step 1: write `test/smoke.test.ts` asserting `VERSION === "0.1.0"`.
- [x] Step 2: `pnpm -C packages/middleware-vercel test` → FAILS.
- [x] Step 3: write configs. `package.json` name `@typesafe-ai/jev-redact-ai-sdk`; deps
  `{"@typesafe-ai/jev-redact":"workspace:*"}`; `peerDependencies: { "ai": "^7" }`; devDeps `ai@^7`,
  `@types/node`, `tsup`, `typescript`, `vitest`.
- [x] Step 4: `pnpm install`; `pnpm -C packages/middleware-vercel test` → PASSES; build emits `dist/`.
- [x] Step 5: **Read the installed AI SDK types/docs** — confirm and record (as comments the next tasks
  rely on): `LanguageModelV2Middleware` and `wrapGenerate`'s argument object (does it include `model`?),
  the `LanguageModelV2CallOptions.prompt` message/part shapes, and the `doGenerate` result `content`
  shape. Adjust Tasks 2–3 type imports to match. (No git commit — N/A.)

## Task 2: Prompt redaction helper
Files: create `packages/middleware-vercel/src/prompt.ts`, `test/prompt.test.ts`.
Consumes: `redact`, `rehydrate`, `Vault`, `Decision` from `@typesafe-ai/jev-redact`; prompt types from `ai`.
Produces: `redactPrompt(prompt, options): Promise<{ prompt; vault: Vault; blocked: boolean; decisions: Decision[] }>`
— deep-clones the prompt, redacts every text part (and string system content) via one `redact()` over a
synthesized chat payload, writes redacted text back, and returns the vault.

- [x] Step 1: write `test/prompt.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { rehydrate } from "@typesafe-ai/jev-redact";
  import { redactPrompt } from "../src/prompt.js";

  test("redacts text parts across messages and preserves non-text parts", async () => {
    const prompt = [
      { role: "system", content: "You are helpful." },
      {
        role: "user",
        content: [
          { type: "text", text: "My name is Alice Johnson." },
          { type: "file", data: "AAAA", mediaType: "image/png" },
        ],
      },
    ];
    const { prompt: out, vault, blocked } = await redactPrompt(prompt as never, {});
    expect(blocked).toBe(false);
    const userParts = (out as any)[1].content;
    expect(userParts[0].text).toContain("[REDACTED_PII");
    expect(userParts[1]).toEqual({ type: "file", data: "AAAA", mediaType: "image/png" });
    expect(rehydrate(userParts[0].text, vault)).toBe("My name is Alice Johnson.");
  });

  test("flags a blocked prompt", async () => {
    const prompt = [{ role: "user", content: [{ type: "text", text: "the admin password is hunter2" }] }];
    const { blocked } = await redactPrompt(prompt as never, {});
    expect(blocked).toBe(true);
  });

  test("does not mutate the input prompt", async () => {
    const prompt = [{ role: "user", content: [{ type: "text", text: "My name is Alice Johnson." }] }];
    await redactPrompt(prompt as never, {});
    expect((prompt as any)[0].content[0].text).toBe("My name is Alice Johnson.");
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `redactPrompt`: `structuredClone` the prompt; collect text refs (string system
  content → message-level; array content → each `{type:"text"}` part); synthesize a chat payload
  `[{role:"user",content:text}, ...]`; `redact(payload, options)`; write `result.output[i].content` back
  into each ref; return `{ prompt: clone, vault, blocked, decisions }`.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 3: createRedactionMiddleware
Files: create `packages/middleware-vercel/src/middleware.ts`, `test/middleware.test.ts`.
Consumes: `redactPrompt` from `prompt.js`; `rehydrate`, `RedactOptions` from core; AI SDK types from `ai`.
Produces: `createRedactionMiddleware(options?): LanguageModelV2Middleware`; `class RedactionBlockedError`
with `decisions`. `options` extends `RedactOptions` with `onReroute?: "redact" | "throw"` (default `redact`).

- [x] Step 1: write `test/middleware.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { createRedactionMiddleware, RedactionBlockedError } from "../src/middleware.js";

  const textOf = (prompt: any) =>
    prompt.map((m: any) => (typeof m.content === "string" ? m.content : m.content.map((p: any) => p.text ?? "").join(""))).join(" ");

  function fakeModel(capture: { prompt?: unknown }) {
    return {
      specificationVersion: "v2",
      provider: "fake",
      modelId: "fake",
      async doGenerate(opts: any) {
        capture.prompt = opts.prompt;
        return {
          content: [{ type: "text", text: `echo: ${textOf(opts.prompt)}` }],
          finishReason: "stop",
          usage: { inputTokens: 1, outputTokens: 1 },
          warnings: [],
        };
      },
    };
  }

  const params = (text: string) => ({ prompt: [{ role: "user", content: [{ type: "text", text }] }] });

  test("model receives redacted prompt; result text is re-hydrated", async () => {
    const capture: { prompt?: unknown } = {};
    const model = fakeModel(capture);
    const mw = createRedactionMiddleware();
    const p = params("My name is Alice Johnson.");
    const result: any = await mw.wrapGenerate!({
      model: model as never,
      params: p as never,
      doGenerate: (async () => model.doGenerate(p)) as never,
    } as never);
    expect(JSON.stringify(capture.prompt)).toContain("[REDACTED_PII");
    expect(JSON.stringify(capture.prompt)).not.toContain("Alice Johnson");
    const out = result.content.find((c: any) => c.type === "text").text;
    expect(out).toContain("Alice Johnson");
  });

  test("a blocked prompt throws and the model is never called", async () => {
    let called = false;
    const model = { ...fakeModel({}), doGenerate: async () => { called = true; return { content: [] }; } };
    const mw = createRedactionMiddleware();
    const p = params("the admin password is hunter2");
    await expect(
      mw.wrapGenerate!({ model: model as never, params: p as never, doGenerate: (async () => model.doGenerate()) as never } as never),
    ).rejects.toBeInstanceOf(RedactionBlockedError);
    expect(called).toBe(false);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `createRedactionMiddleware`: return `{ middlewareVersion: "v2", wrapGenerate }`
  (final key names per Task 1's reading). `wrapGenerate({ model, params })`: `const { prompt, vault,
  blocked } = await redactPrompt(params.prompt, options)`; if `blocked` throw `RedactionBlockedError`;
  `const result = await model.doGenerate({ ...params, prompt })`; re-hydrate each text part of
  `result.content` with `vault`; return the result. (REROUTE already surfaces as a non-blocked redact.)
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 4: Public surface + workspace verify
Files: rewrite `packages/middleware-vercel/src/index.ts`; create `test/integration.test.ts`.
Consumes: everything above.
Produces: `index.ts` re-exports `createRedactionMiddleware`, `RedactionBlockedError`, `redactPrompt`,
option types, `VERSION`.

- [x] Step 1: write `test/integration.test.ts` that imports `createRedactionMiddleware` from
  `../src/index.js`, wraps a fake model, and asserts a HIPAA-preset (`@typesafe-ai/jev-redact-policy`,
  add as devDep) prompt with health data throws `RedactionBlockedError`.
- [x] Step 2: run → FAILS (index doesn't export it yet).
- [x] Step 3: rewrite `index.ts` re-exports.
- [x] Step 4: run → PASSES; then full `pnpm -C packages/middleware-vercel test` and `pnpm -r build`.
- [~] Step 5: commit — N/A.
