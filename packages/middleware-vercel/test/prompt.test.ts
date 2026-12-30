import { expect, test } from "vitest";
import { rehydrate } from "veilgate";
import { redactPrompt } from "../src/prompt.js";

test("redacts text parts across messages and forwards allowed binary parts unchanged", async () => {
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
  const { prompt: out, vault, blocked } = await redactPrompt(prompt as never, {
    onUninspectable: "allow",
  });
  expect(blocked).toBe(false);
  const userParts = (out as never as { content: { type: string; text?: string }[] }[])[1]!.content;
  expect(userParts[0]!.text).toContain("[REDACTED_PII");
  expect(userParts[1]).toEqual({ type: "file", data: "AAAA", mediaType: "image/png" });
  expect(rehydrate(userParts[0]!.text!, vault)).toBe("My name is Alice Johnson.");
});

test("flags a blocked prompt", async () => {
  const prompt = [
    { role: "user", content: [{ type: "text", text: "the admin password is hunter2" }] },
  ];
  const { blocked } = await redactPrompt(prompt as never, {});
  expect(blocked).toBe(true);
});

test("does not mutate the input prompt", async () => {
  const prompt = [
    { role: "user", content: [{ type: "text", text: "My name is Alice Johnson." }] },
  ];
  await redactPrompt(prompt as never, {});
  expect((prompt[0] as { content: { text: string }[] }).content[0]!.text).toBe(
    "My name is Alice Johnson.",
  );
});

test("redacts a string system message", async () => {
  const prompt = [{ role: "system", content: "Contact is Alice Johnson at the office." }];
  const { prompt: out } = await redactPrompt(prompt as never, {});
  expect((out as never as { content: string }[])[0]!.content).toContain("[REDACTED_PII");
});
