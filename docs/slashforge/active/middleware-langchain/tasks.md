# jev-redact LangChain middleware — Tasks

Execution: task-by-task TDD (red → green). No git (carried); commit steps N/A. One Phase 6 verify +
Phase 7 review at the end.

---

## Task 1: Scaffold + read the real @langchain/core types
Files: create `packages/middleware-langchain/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`,
`src/index.ts` (temp `export const VERSION = "0.1.0";`), `test/smoke.test.ts`.
Produces: a buildable package with `@langchain/core` installed; confirmed shapes for Tasks 2–3.

- [x] Step 1: write `test/smoke.test.ts` asserting `VERSION === "0.1.0"`.
- [x] Step 2: `pnpm -C packages/middleware-langchain test` → FAILS.
- [x] Step 3: write configs. `package.json` name `@typesafe-ai/jev-redact-langchain`; deps
  `{"@typesafe-ai/jev-redact":"workspace:*"}`; `peerDependencies: { "@langchain/core": "^0.3" }`; devDeps
  `@langchain/core@^0.3`, `@typesafe-ai/jev-redact-policy` (workspace), `@types/node`, `tsup`,
  `typescript`, `vitest`. `tsup.config.ts` `external: ["@langchain/core"]`.
- [x] Step 4: `pnpm install`; test → PASSES; build emits `dist/`.
- [x] Step 5: **Read installed `@langchain/core` types** — confirm `BaseMessage.content`
  (`string | MessageContentComplex[]`, and the `{type:"text", text}` part shape), how to read an
  `AIMessage`'s content, `RunnableLambda.from`, and the chat model `invoke(input): Promise<AIMessage…>`
  signature. Record as comments Tasks 2–3 rely on. (No git commit — N/A.)

## Task 2: redactMessages + re-hydration helper
Files: create `packages/middleware-langchain/src/messages.ts`, `test/messages.test.ts`.
Consumes: `redact`, `rehydrate`, `Vault`, `Decision` from core; message types from `@langchain/core`.
Produces: `redactMessages(messages, options): Promise<{ messages: BaseMessage[]; vault: Vault; blocked:
boolean; decisions: Decision[] }>`; `rehydrateMessage(message, vault): BaseMessage` (re-hydrates text
content).

- [x] Step 1: write `test/messages.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { HumanMessage, SystemMessage } from "@langchain/core/messages";
  import { rehydrate } from "@typesafe-ai/jev-redact";
  import { redactMessages } from "../src/messages.js";

  test("redacts string content and flags not-blocked", async () => {
    const input = [new SystemMessage("You are helpful."), new HumanMessage("My name is Alice Johnson.")];
    const { messages, vault, blocked } = await redactMessages(input, {});
    expect(blocked).toBe(false);
    const human = messages[1]!.content as string;
    expect(human).toContain("[REDACTED_PII");
    expect(rehydrate(human, vault)).toBe("My name is Alice Johnson.");
  });

  test("redacts {type:text} parts and preserves non-text parts", async () => {
    const input = [new HumanMessage({ content: [
      { type: "text", text: "My name is Alice Johnson." },
      { type: "image_url", image_url: "http://x/y.png" },
    ] })];
    const { messages } = await redactMessages(input, {});
    const parts = messages[0]!.content as any[];
    expect(parts[0].text).toContain("[REDACTED_PII");
    expect(parts[1]).toEqual({ type: "image_url", image_url: "http://x/y.png" });
  });

  test("flags a blocked message and does not mutate the input", async () => {
    const input = [new HumanMessage("the admin password is hunter2")];
    const original = input[0]!.content;
    const { blocked } = await redactMessages(input, {});
    expect(blocked).toBe(true);
    expect(input[0]!.content).toBe(original);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. `redactMessages`: for each message read its text (string content, or
  `{type:"text"}` parts), run one `redact()` over a synthesized chat payload, and build **new** message
  instances (same class/role) with redacted text written back, non-text parts preserved; return vault +
  flags. `rehydrateMessage`: rebuild a message with `rehydrate()` applied to its text content.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 3: withRedaction Runnable
Files: create `packages/middleware-langchain/src/runnable.ts`, `test/runnable.test.ts`.
Consumes: `redactMessages`, `rehydrateMessage` from `messages.js`; `RunnableLambda` + message types from
`@langchain/core`.
Produces: `withRedaction(model, options?): Runnable`; `class RedactionBlockedError` with `decisions`.
`options` extends `RedactOptions` with `onReroute?: "redact" | "throw"`.

- [x] Step 1: write `test/runnable.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { HumanMessage, AIMessage, type BaseMessage } from "@langchain/core/messages";
  import { withRedaction, RedactionBlockedError } from "../src/runnable.js";

  const textOf = (messages: BaseMessage[]) =>
    messages.map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content))).join(" ");

  function fakeModel(capture: { messages?: BaseMessage[] }) {
    return {
      lc_serializable: true,
      async invoke(messages: BaseMessage[]) {
        capture.messages = messages;
        return new AIMessage(`echo: ${textOf(messages)}`);
      },
    };
  }

  test("model receives redacted messages; reply is re-hydrated", async () => {
    const capture: { messages?: BaseMessage[] } = {};
    const safe = withRedaction(fakeModel(capture) as never);
    const reply: any = await safe.invoke([new HumanMessage("My name is Alice Johnson.")]);
    expect(textOf(capture.messages!)).toContain("[REDACTED_PII");
    expect(textOf(capture.messages!)).not.toContain("Alice Johnson");
    expect(reply.content).toContain("Alice Johnson");
  });

  test("a blocked message throws and the model is never invoked", async () => {
    let called = false;
    const model = { lc_serializable: true, invoke: async () => { called = true; return new AIMessage("x"); } };
    const safe = withRedaction(model as never);
    await expect(safe.invoke([new HumanMessage("the admin password is hunter2")])).rejects.toBeInstanceOf(
      RedactionBlockedError,
    );
    expect(called).toBe(false);
  });

  test("accepts a plain string input", async () => {
    const capture: { messages?: BaseMessage[] } = {};
    const safe = withRedaction(fakeModel(capture) as never);
    await safe.invoke("My name is Alice Johnson." as never);
    expect(textOf(capture.messages!)).toContain("[REDACTED_PII");
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `withRedaction` with `RunnableLambda.from(async (input) => { coerce to messages;
  const { messages, vault, blocked, decisions } = await redactMessages(msgs, options); if blocked throw
  RedactionBlockedError; if onReroute==="throw" and a REROUTE_LOCAL decision exists, throw; const reply =
  await model.invoke(messages); return rehydrateMessage(reply, vault); })`. Coerce: string →
  `[new HumanMessage(string)]`; array used as-is.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 4: Public surface + preset integration
Files: rewrite `packages/middleware-langchain/src/index.ts`; create `test/integration.test.ts`.
Consumes: everything above; `PRESETS` from `@typesafe-ai/jev-redact-policy`.
Produces: `index.ts` re-exports `withRedaction`, `redactMessages`, `rehydrateMessage`,
`RedactionBlockedError`, option types, `VERSION`.

- [x] Step 1: write `test/integration.test.ts`: wrap a fake model with `PRESETS["hipaa-safe-harbor"]`
  and assert `invoke([HumanMessage("the patient was diagnosed with diabetes")])` throws
  `RedactionBlockedError`.
- [x] Step 2: run → FAILS.
- [x] Step 3: rewrite `index.ts` re-exports.
- [x] Step 4: run → PASSES; then full `pnpm -C packages/middleware-langchain test` and `pnpm -r build`.
- [~] Step 5: commit — N/A.
