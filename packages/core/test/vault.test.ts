import { expect, test } from "vitest";
import { Vault, rehydrate } from "../src/vault/index.js";

test("typed, per-type incrementing placeholders", () => {
  const v = new Vault();
  expect(v.store("Alice", "PII_NAME")).toBe("[REDACTED_PII_NAME_1]");
  expect(v.store("Bob", "PII_NAME")).toBe("[REDACTED_PII_NAME_2]");
  expect(v.store("sk-xyz", "SECRET")).toBe("[REDACTED_SECRET_1]");
});

test("get resolves a placeholder back to its original", () => {
  const v = new Vault();
  const p = v.store("Alice", "PII_NAME");
  expect(v.get(p)).toBe("Alice");
  expect(v.get("[REDACTED_NOPE_9]")).toBeUndefined();
});

test("rehydrate restores every stored original", () => {
  const v = new Vault();
  const a = v.store("Alice", "PII_NAME");
  const s = v.store("sk-xyz", "SECRET");
  expect(rehydrate(`Hi ${a}, key ${s} ok`, v)).toBe("Hi Alice, key sk-xyz ok");
});

test("rehydrates nested placeholders (a stored value that contains another placeholder)", () => {
  const v = new Vault();
  const inner = v.store("123-45-6789", "SSN"); // [REDACTED_SSN_1]
  const outer = v.store(`email ${inner}`, "PII"); // stored value contains the inner placeholder
  expect(rehydrate(outer, v)).toBe("email 123-45-6789");
});

test("entries exposes the mapping", () => {
  const v = new Vault();
  v.store("Alice", "PII_NAME");
  expect(v.entries()).toEqual([["[REDACTED_PII_NAME_1]", "Alice"]]);
});

test("a placeholder already in the payload is never reused", async () => {
  const { redact } = await import("../src/redact.js");
  const { output, vault } = await redact(
    [
      { role: "user", content: "new number 987-65-4321" },
      { role: "assistant", content: "the earlier one was [REDACTED_SSN_1]" },
    ],
    { format: "chat" },
  );
  const [first, second] = output as { content: string }[];
  expect(first!.content).toBe("new number [REDACTED_SSN_2]");
  expect(rehydrate(second!.content, vault)).toBe("the earlier one was [REDACTED_SSN_1]");
});

test.each([
  ["a custom placeholder type", "pii", "noted [REDACTED_pii_7]"],
  ["a type with a hyphen", "Health-Data", "noted [REDACTED_Health-Data_7]"],
])("reserves %s", (_name, type, text) => {
  const vault = new Vault();
  vault.reserve(text);
  expect(vault.store("x", type)).toBe(`[REDACTED_${type}_8]`);
});

test.each([
  ["a JSON object key", { "[REDACTED_SSN_1]": "prev", now: "987-65-4321" }, "json"],
  [
    "an unscanned chat field",
    [{ role: "assistant", content: "987-65-4321", tool_calls: [{ arguments: "[REDACTED_SSN_1]" }] }],
    "chat",
  ],
] as const)("does not reuse a placeholder found in %s", async (_name, payload, format) => {
  const { redact } = await import("../src/redact.js");
  const { vault } = await redact(payload as never, { format });
  expect(vault.get("[REDACTED_SSN_1]")).toBeUndefined();
  expect(vault.get("[REDACTED_SSN_2]")).toBe("987-65-4321");
});
