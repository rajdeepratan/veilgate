import { expect, test } from "vitest";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { rehydrate } from "veilgate";
import { redactMessages, rehydrateMessage } from "../src/messages.js";

test("redacts string content and is not blocked", async () => {
  const input = [
    new SystemMessage("You are helpful."),
    new HumanMessage("My name is Alice Johnson."),
  ];
  const { messages, vault, blocked } = await redactMessages(input, {});
  expect(blocked).toBe(false);
  const human = messages[1]!.content as string;
  expect(human).toContain("[REDACTED_PII");
  expect(rehydrate(human, vault)).toBe("My name is Alice Johnson.");
});

test("redacts {type:text} parts and preserves non-text parts", async () => {
  const input = [
    new HumanMessage({
      content: [
        { type: "text", text: "My name is Alice Johnson." },
        { type: "image_url", image_url: "http://x/y.png" },
      ],
    }),
  ];
  const { messages } = await redactMessages(input, {});
  const parts = messages[0]!.content as Array<{ type: string; text?: string }>;
  expect(parts[0]!.text).toContain("[REDACTED_PII");
  expect(parts[1]).toEqual({ type: "image_url", image_url: "http://x/y.png" });
});

test("flags a blocked message and does not mutate the input", async () => {
  const input = [new HumanMessage("the admin password is hunter2")];
  const original = input[0]!.content;
  const { blocked } = await redactMessages(input, {});
  expect(blocked).toBe(true);
  expect(input[0]!.content).toBe(original);
});

test("preserves the message class/role", async () => {
  const input = [new HumanMessage("My name is Alice Johnson.")];
  const { messages } = await redactMessages(input, {});
  expect(messages[0]).toBeInstanceOf(HumanMessage);
});

test("rehydrateMessage restores a redacted reply", async () => {
  const input = [new HumanMessage("My name is Alice Johnson.")];
  const { messages, vault } = await redactMessages(input, {});
  const restored = rehydrateMessage(messages[0]!, vault);
  expect(restored.content).toBe("My name is Alice Johnson.");
});
