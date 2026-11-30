import { expect, test } from "vitest";
import { chunk, inferFormat } from "../src/chunker/index.js";
import type { ChatMessage } from "../src/types.js";

test("text splits into sentence spans and rebuilds identically", () => {
  const r = chunk("Alice lives in Austin. She pays with card.");
  expect(r.format).toBe("text");
  expect(r.spans).toHaveLength(2);
  expect(r.rebuild(new Map())).toBe("Alice lives in Austin. She pays with card.");
});

test("text rebuild replaces one span by id", () => {
  const r = chunk("Alice lives in Austin. She pays with card.");
  const out = r.rebuild(new Map([[r.spans[0]!.id, "[REDACTED_PII_1]"]]));
  expect(out).toBe("[REDACTED_PII_1] She pays with card.");
});

test("text with no sentence terminator is one span", () => {
  const r = chunk("just a fragment with no period");
  expect(r.spans).toHaveLength(1);
  expect(r.spans[0]!.text).toBe("just a fragment with no period");
});

test("chat splits into one span per message and rebuilds shape", () => {
  const msgs: ChatMessage[] = [
    { role: "user", content: "hi" },
    { role: "assistant", content: "hello" },
  ];
  const r = chunk(msgs);
  expect(r.format).toBe("chat");
  expect(r.spans.map((s) => s.text)).toEqual(["hi", "hello"]);
  const out = r.rebuild(new Map([[r.spans[1]!.id, "HELLO"]])) as ChatMessage[];
  expect(out[1]!.content).toBe("HELLO");
  expect(out[0]!.content).toBe("hi");
});

test("json splits string field values and rebuilds shape", () => {
  const r = chunk({ name: "Bob", age: 30, note: "secret" });
  expect(r.format).toBe("json");
  expect(r.spans.map((s) => s.text).sort()).toEqual(["Bob", "secret"]);
  const byText = (t: string) => r.spans.find((s) => s.text === t)!.id;
  const out = r.rebuild(new Map([[byText("secret"), "[X]"]])) as Record<string, unknown>;
  expect(out).toEqual({ name: "Bob", age: 30, note: "[X]" });
});

test("json recurses into nested objects and arrays", () => {
  const r = chunk({ user: { bio: "hello" }, tags: ["a", "b"] });
  expect(r.spans.map((s) => s.text).sort()).toEqual(["a", "b", "hello"]);
});
