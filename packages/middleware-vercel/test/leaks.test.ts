import { generateText, jsonSchema, stepCountIs, tool, wrapLanguageModel } from "ai";
import { expect, test } from "vitest";
import {
  createRedactionMiddleware,
  RedactionBlockedError,
  redactPrompt,
  UninspectableContentError,
} from "../src/index.js";
import { Vault } from "veilgate";
import { rehydrateContent } from "../src/reply.js";

// SSN- and card-shaped values: the local regex detects them without Jev.
// Key names are chosen so the mock evaluator does not flag them.
const SSN = "123-45-6789";
const CARD = 4111111111111111;

const usage = { inputTokens: { total: 1 }, outputTokens: { total: 1 } };

async function send(messages: any[], options: any = {}, reply?: any[]) {
  const seen: any[] = [];
  const model: any = {
    specificationVersion: "v4",
    provider: "fake",
    modelId: "fake",
    supportedUrls: { "*/*": [/.*/] },
    async doGenerate(opts: any) {
      seen.push(opts.prompt);
      return {
        content: reply ?? [{ type: "text", text: "ok" }],
        finishReason: { unified: "stop", raw: "stop" },
        usage,
        warnings: [],
      };
    },
  };
  const wrapped = wrapLanguageModel({ model, middleware: createRedactionMiddleware(options) });
  const result = await generateText({ model: wrapped, messages }).catch((error) => ({ error }));
  return { result: result as any, seen, sent: JSON.stringify(seen) };
}

const user = (...content: any[]) => ({ role: "user", content });
const text = (value: string) => ({ type: "text", text: value });
const call = (input: unknown) => ({
  role: "assistant",
  content: [{ type: "tool-call", toolCallId: "1", toolName: "lookup", input }],
});
const answer = (output: unknown) => ({
  role: "tool",
  content: [{ type: "tool-result", toolCallId: "1", toolName: "lookup", output }],
});
const toolTurn = (output: unknown, input: unknown = {}) => [user(text("go")), call(input), answer(output)];

test("redacts tool-call inputs, at any depth", async () => {
  const { sent, seen } = await send(toolTurn({ type: "text", value: "done" }, { rows: [{ id: SSN }] }));
  expect(seen).toHaveLength(1);
  expect(sent).not.toContain(SSN);
  expect(sent).toContain("[REDACTED_SSN_1]");
});

test.each([
  ["json", { type: "json", value: { id: SSN } }],
  ["text", { type: "text", value: `number ${SSN}` }],
  ["error-text", { type: "error-text", value: `failed for ${SSN}` }],
  ["error-json", { type: "error-json", value: [SSN] }],
  ["content", { type: "content", value: [{ type: "text", text: SSN }] }],
  ["execution-denied", { type: "execution-denied", reason: `not for ${SSN}` }],
])("redacts a %s tool result", async (_name, output) => {
  const { sent, seen } = await send(toolTurn(output));
  expect(seen).toHaveLength(1);
  expect(sent).not.toContain(SSN);
});

test("redacts a number, leaving other numbers as numbers", async () => {
  const { seen } = await send(toolTurn({ type: "json", value: { id: CARD, count: 3 } }));
  const output = seen[0][2].content[0].output.value;
  expect(output.id).toMatch(/^\[REDACTED_CREDIT_CARD_1\]$/);
  expect(output.count).toBe(3);
});

test("redacts reasoning and approval reasons", async () => {
  const { prompt } = await redactPrompt(
    [
      { role: "assistant", content: [{ type: "reasoning", text: `saw ${SSN}` }] },
      {
        role: "tool",
        content: [{ type: "tool-approval-response", approvalId: "a", approved: false, reason: SSN }],
      },
    ] as never,
  );
  expect(JSON.stringify(prompt)).not.toContain(SSN);
});

const b64 = (value: string) => Buffer.from(value).toString("base64");
const unb64 = (value: string) => Buffer.from(value, "base64").toString("utf8");
const file = (data: unknown, mediaType: string, filename?: string) => ({ type: "file", data, mediaType, filename });

test.each([
  ["a base64 text file", file(b64(`id ${SSN}`), "text/plain")],
  ["a JSON file in bytes", file(new TextEncoder().encode(`{"id":"${SSN}"}`), "application/json")],
])("redacts %s", async (_name, part) => {
  const { seen } = await send([user(part)]);
  const data = seen[0][0].content[0].data.data;
  const decoded = typeof data === "string" ? unb64(data) : new TextDecoder().decode(data);
  expect(decoded).toContain("[REDACTED_SSN_1]");
  expect(decoded).not.toContain(SSN);
});

test("redacts an inline text file and a file name", async () => {
  const { seen } = await send([user(file({ type: "text", text: SSN }, "text/plain", `${SSN}.txt`))]);
  expect(seen).toHaveLength(1);
  expect(JSON.stringify(seen)).not.toContain(SSN);
});

const PNG = b64("not really a png");
const unreadable: [string, any][] = [
  ["an image", file(PNG, "image/png")],
  ["a PDF", file(PNG, "application/pdf")],
  ["a file URL", file(new URL("https://example.com/a.txt"), "text/plain")],
  ["a text file that is not UTF-8", file(new Uint8Array([0xff, 0xfe, 0x00]), "text/plain")],
];

test.each(unreadable)("refuses %s without calling the model", async (_name, part) => {
  const { result, seen } = await send([user(text("look"), part)]);
  expect(result.error?.name).toBe("UninspectableContentError");
  expect(result.error).toBeInstanceOf(RedactionBlockedError);
  expect(seen).toHaveLength(0);
});

test.each([
  // The SDK rejects bad base64 itself, so this is only reachable through redactPrompt.
  ["a text file that is not base64", { role: "user", content: [file({ type: "data", data: "not base64!" }, "text/plain")] }],
  ["a provider file reference", { role: "user", content: [file({ type: "reference", reference: { x: "f" } }, "text/plain")] }],
  ["a custom part", { role: "assistant", content: [{ type: "custom", kind: "a.b" }] }],
  ["an unknown part", { role: "user", content: [{ type: "hologram", data: SSN }] }],
  ["an unknown tool output", { role: "tool", content: [{ type: "tool-result", output: { type: "hologram" } }] }],
])("redactPrompt refuses %s, naming no content", async (_name, message) => {
  const error = await redactPrompt([message] as never).catch((e) => e);
  expect(error).toBeInstanceOf(UninspectableContentError);
  expect(error.message).not.toContain(SSN);
});

test('onUninspectable: "allow" forwards unreadable content and still redacts the rest', async () => {
  const { seen } = await send([user(text(SSN), file(PNG, "image/png"))], { onUninspectable: "allow" });
  expect(seen[0][0].content[0].text).toBe("[REDACTED_SSN_1]");
  expect(seen[0][0].content[1].data.data).toBe(PNG);
});

test("a block still refuses when unreadable content is allowed", async () => {
  const { result, seen } = await send(
    [user(text("the admin password is hunter2"), file(PNG, "image/png"))],
    { onUninspectable: "allow" },
  );
  expect(result.error?.name).toBe("RedactionBlockedError");
  expect(seen).toHaveLength(0);
});

test.each([
  ["a name", "Alice Johnson"],
  ["a secret", SSN],
  // The full policy applies to field names too, so this mock-flagged one is refused.
  ["a field called password", "password"],
])("refuses %s used as an object key", async (_name, key) => {
  const { result, seen } = await send(toolTurn({ type: "json", value: { [key]: 1 } }));
  expect(result.error?.name).toBe("RedactionBlockedError");
  expect(seen).toHaveLength(0);
});

test("a secret used as a key never reaches Jev", async () => {
  let calls = 0;
  const client = {
    systemOne: async () => {
      calls++;
      return { answers: {} };
    },
  };
  const { blocked } = await redactPrompt(toolTurn({ type: "json", value: { [SSN]: "x" } }) as never, {
    mode: "live",
    client,
  });
  expect(blocked).toBe(true);
  expect(calls).toBe(0);
});

const toolCall = (input: unknown) => ({ type: "tool-call", toolCallId: "9", toolName: "lookup", input: JSON.stringify(input) });

test("a returned tool call carries the originals, with quotes and backslashes intact", async () => {
  // A whole-span redaction stores the full value, quotes and backslashes included.
  const original = 'My name is "Al" C:\\temp';
  const { result } = await send([user(text(original))], {}, [toolCall({ note: "[REDACTED_PII_1]", n: 3 })]);
  expect(result.toolCalls[0].input).toEqual({ note: original, n: 3 });
});

test("reply arguments without placeholders are left exactly as sent", () => {
  const vault = new Vault();
  vault.store(SSN, "SSN");
  const input = '{ "n": 12345678901234567890 }';
  const [part] = rehydrateContent([{ type: "tool-call", toolCallId: "9", toolName: "lookup", input }], vault);
  expect(part).toMatchObject({ input });
});

test("a tool run sees originals while the model never does", async () => {
  const seen: any[] = [];
  const received: unknown[] = [];
  const model: any = {
    specificationVersion: "v4",
    provider: "fake",
    modelId: "fake",
    supportedUrls: {},
    async doGenerate(opts: any) {
      seen.push(opts.prompt);
      const first = seen.length === 1;
      return {
        content: first ? [toolCall({ id: "[REDACTED_SSN_1]" })] : [{ type: "text", text: "done [REDACTED_SSN_1]" }],
        finishReason: { unified: first ? "tool-calls" : "stop", raw: "x" },
        usage,
        warnings: [],
      };
    },
  };
  const result = await generateText({
    model: wrapLanguageModel({ model, middleware: createRedactionMiddleware() }),
    prompt: `look up ${SSN}`,
    stopWhen: stepCountIs(2),
    tools: {
      lookup: tool({
        inputSchema: jsonSchema<{ id: string }>({ type: "object", properties: { id: { type: "string" } } }),
        execute: async (input) => {
          received.push(input);
          return { id: input.id };
        },
      }),
    },
  });
  expect(received).toEqual([{ id: SSN }]);
  expect(seen).toHaveLength(2);
  expect(JSON.stringify(seen)).not.toContain(SSN);
  expect(result.text).toBe(`done ${SSN}`);
});
