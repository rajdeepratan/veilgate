import { expect, test, beforeEach } from "vitest";
import { redact, rehydrate } from "../src/index.js";
import type { ChatMessage } from "../src/index.js";

beforeEach(() => {
  delete process.env.TYPESAFE_API_KEY; // proves mock mode needs no key
});

test("regex span is redacted with zero Jev cost for that match", async () => {
  const r = await redact("deploy key AKIAIOSFODNN7EXAMPLE now");
  expect(r.output).not.toContain("AKIAIOSFODNN7EXAMPLE");
  expect(r.output).toMatch(/\[REDACTED_[A-Z_]+_1\]/);
  expect(r.stats.regexRedactions).toBe(1);
});

test("direct-PII sentence redacts and round-trips via the vault", async () => {
  const r = await redact("My name is Alice Johnson.");
  expect(r.output).toContain("[REDACTED_PII");
  expect(rehydrate(r.output as string, r.vault)).toBe("My name is Alice Johnson.");
});

test("round-trips a span that both regex and policy redact (nested placeholders)", async () => {
  const input = "email Alice Johnson, ssn 123-45-6789";
  const r = await redact(input);
  expect(r.output).not.toContain("123-45-6789");
  expect(rehydrate(r.output as string, r.vault)).toBe(input);
});

test("credentials sentence sets blocked and records a BLOCK decision", async () => {
  const r = await redact("The admin password is hunter2 and the API key is live there.");
  expect(r.blocked).toBe(true);
  expect(r.decisions.some((d) => d.action === "BLOCK")).toBe(true);
});

test("benign payload passes through untouched and is not blocked", async () => {
  const r = await redact("The service restarted at 02:00 UTC.");
  expect(r.output).toBe("The service restarted at 02:00 UTC.");
  expect(r.blocked).toBe(false);
  expect(r.stats.actions.ALLOW).toBeGreaterThan(0);
});

test("json payload redacts a field and keeps the shape", async () => {
  const r = await redact({ note: "My name is Alice Johnson.", id: "ORD-1" });
  const out = r.output as Record<string, unknown>;
  expect(out.id).toBe("ORD-1");
  expect(out.note).toContain("[REDACTED_PII");
});

test("chat payload redacts a message and preserves roles", async () => {
  const msgs: ChatMessage[] = [
    { role: "system", content: "You are helpful." },
    { role: "user", content: "My name is Alice Johnson." },
  ];
  const r = await redact(msgs);
  const out = r.output as ChatMessage[];
  expect(out[0]!.content).toBe("You are helpful.");
  expect(out[1]!.content).toContain("[REDACTED_PII");
  expect(out[1]!.role).toBe("user");
});

test("live mode never sends a regex-stripped secret to Jev in the ambient state", async () => {
  let capturedState = "";
  const client = {
    systemOne: async (req: { state: string }) => {
      capturedState = req.state;
      return { answers: {} };
    },
  };
  await redact("deploy key AKIAIOSFODNN7EXAMPLE now", { mode: "live", client });
  expect(capturedState).not.toContain("AKIAIOSFODNN7EXAMPLE");
  expect(capturedState).toContain("[REDACTED_AWS_KEY_1]");
});

test("mixed payload: regex secret + contextual reroute in one call", async () => {
  const r = await redact(
    "The VP of Sales who moved to Austin uses token AKIAIOSFODNN7EXAMPLE daily.",
  );
  expect(r.output).not.toContain("AKIAIOSFODNN7EXAMPLE");
  expect(r.decisions.some((d) => d.action === "REROUTE_LOCAL")).toBe(true);
});
