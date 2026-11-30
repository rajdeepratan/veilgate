import { expect, test } from "vitest";
import { HumanMessage, AIMessage, type BaseMessage } from "@langchain/core/messages";
import { withRedaction, RedactionBlockedError } from "../src/runnable.js";

const textOf = (messages: BaseMessage[]) =>
  messages
    .map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content)))
    .join(" ");

function fakeModel(capture: { messages?: BaseMessage[] }) {
  return {
    async invoke(messages: BaseMessage[]) {
      capture.messages = messages;
      return new AIMessage(`echo: ${textOf(messages)}`);
    },
  };
}

test("model receives redacted messages; reply is re-hydrated", async () => {
  const capture: { messages?: BaseMessage[] } = {};
  const safe = withRedaction(fakeModel(capture) as never);
  const reply: BaseMessage = await safe.invoke([new HumanMessage("My name is Alice Johnson.")]);
  expect(textOf(capture.messages!)).toContain("[REDACTED_PII");
  expect(textOf(capture.messages!)).not.toContain("Alice Johnson");
  expect(reply.content).toContain("Alice Johnson");
});

test("a blocked message throws and the model is never invoked", async () => {
  let called = false;
  const model = {
    invoke: async () => {
      called = true;
      return new AIMessage("x");
    },
  };
  const safe = withRedaction(model as never);
  await expect(
    safe.invoke([new HumanMessage("the admin password is hunter2")]),
  ).rejects.toBeInstanceOf(RedactionBlockedError);
  expect(called).toBe(false);
});

test("rejects an unsupported input with a clear error", async () => {
  const safe = withRedaction(fakeModel({}) as never);
  await expect(safe.invoke({ notMessages: true } as never)).rejects.toThrow(
    /string or an array of/i,
  );
});

test("accepts a plain string input", async () => {
  const capture: { messages?: BaseMessage[] } = {};
  const safe = withRedaction(fakeModel(capture) as never);
  await safe.invoke("My name is Alice Johnson.");
  expect(textOf(capture.messages!)).toContain("[REDACTED_PII");
});
