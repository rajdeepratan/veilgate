import { generateText, jsonSchema, stepCountIs, tool, wrapLanguageModel } from "ai";
import { expect, test } from "vitest";
import {
  createRedactionMiddleware,
  RedactionBlockedError,
  redactPrompt,
  UninspectableContentError,
} from "../src/index.js";
import { rehydrate, Vault } from "veilgate";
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

test.each([
  ["a key the regex matches", "123-45-6780"],
  ["a key the policy flags", "Alice Johnson"],
])("redactPrompt returns no prompt for %s", async (_name, key) => {
  const result = await redactPrompt(toolTurn({ type: "json", value: { [key]: SSN } }) as never);
  expect(result.blocked).toBe(true);
  expect(JSON.stringify(result.prompt)).not.toContain(SSN);
  expect(JSON.stringify(result.prompt)).not.toContain(key);
});

test("a tool returning a Date is redacted, not refused", async () => {
  const seen: any[] = [];
  const model: any = {
    specificationVersion: "v4",
    provider: "fake",
    modelId: "fake",
    supportedUrls: {},
    async doGenerate(opts: any) {
      seen.push(opts.prompt);
      const first = seen.length === 1;
      return {
        content: first ? [toolCall({})] : [{ type: "text", text: "done" }],
        finishReason: { unified: first ? "tool-calls" : "stop", raw: "x" },
        usage,
        warnings: [],
      };
    },
  };
  await generateText({
    model: wrapLanguageModel({ model, middleware: createRedactionMiddleware() }),
    prompt: "go",
    stopWhen: stepCountIs(2),
    tools: {
      lookup: tool({
        inputSchema: jsonSchema<object>({ type: "object" }),
        execute: async () => ({ at: new Date(0), id: SSN }),
      }),
    },
  });
  expect(seen).toHaveLength(2);
  expect(JSON.stringify(seen)).not.toContain(SSN);
});

test("a class instance is inspected in its JSON form", async () => {
  class Row {
    toJSON() {
      return { id: SSN, at: new Date(0) };
    }
  }
  const { prompt } = await redactPrompt(toolTurn({ type: "json", value: new Row() }) as never);
  const output = (prompt as any)[2].content[0].output.value;
  expect(output).toEqual({ id: "[REDACTED_SSN_1]", at: "1970-01-01T00:00:00.000Z" });
});

test("a value with no JSON form is refused", async () => {
  const cycle: any = {};
  cycle.self = cycle;
  for (const value of [cycle, { n: 1n }]) {
    const error = await redactPrompt(toolTurn({ type: "json", value }) as never).catch((e) => e);
    expect(error).toBeInstanceOf(UninspectableContentError);
  }
});

test("a __proto__ key does not let its value through", async () => {
  const input = JSON.parse(`{"__proto__":"${SSN}"}`);
  const { sent } = await send(toolTurn({ type: "text", value: "done" }, input));
  expect(sent).not.toContain(SSN);
});

test("a placeholder used as an argument key is restored", () => {
  const vault = new Vault();
  const placeholder = vault.store(SSN, "SSN");
  const [part] = rehydrateContent(
    [{ type: "tool-call", toolCallId: "9", toolName: "lookup", input: JSON.stringify({ [placeholder]: 1 }) }],
    vault,
  );
  expect(JSON.parse((part as any).input)).toEqual({ [SSN]: 1 });
});

test("the input is never mutated", async () => {
  const bytes = new TextEncoder().encode(SSN);
  const input = [
    user(text(SSN), file(b64(SSN), "text/plain"), file(bytes, "text/plain")),
    call({ rows: [{ id: SSN, n: CARD }] }),
    answer({ type: "json", value: { id: SSN } }),
  ];
  const before = structuredClone(input);
  await redactPrompt(input as never);
  expect(input).toEqual(before);
});

test("binary data inside a tool result is refused", async () => {
  const value = { blob: Buffer.from(SSN) };
  const error = await redactPrompt(toolTurn({ type: "json", value }) as never).catch((e) => e);
  expect(error).toBeInstanceOf(UninspectableContentError);
});

test.each([
  ["a PDF", file(PNG, "application/pdf")],
  ["a file URL", file(new URL("https://example.com/a.txt"), "text/plain")],
  ["an unknown part", { type: "hologram", data: "x" }],
])('onUninspectable: "allow" leaves %s as it was', async (_name, part) => {
  const { prompt } = await redactPrompt([user(text(SSN), part)] as never, { onUninspectable: "allow" });
  const content = (prompt as any)[0].content;
  expect(content[0].text).toBe("[REDACTED_SSN_1]");
  expect(content[1]).toEqual(part);
});

test("the vault restores every redacted value in a structured prompt", async () => {
  const input = [
    user(text(SSN), file({ type: "text", text: `id 123-45-6780` }, "text/plain")),
    call({ rows: [{ id: "My name is Alice Johnson.", n: CARD }] }),
  ];
  const { prompt, vault } = await redactPrompt(input as never);
  const out = prompt as any;
  expect(rehydrate(out[0].content[0].text, vault)).toBe(SSN);
  expect(rehydrate(out[0].content[1].data.text, vault)).toBe("id 123-45-6780");
  const row = out[1].content[0].input.rows[0];
  expect(rehydrate(row.id, vault)).toBe("My name is Alice Johnson.");
  expect(rehydrate(row.n, vault)).toBe(String(CARD));
});

test.each([
  ["binary data", { note: SSN, blob: new Uint8Array([1]) }],
  ["a BigInt", { note: SSN, n: 1n }],
])('"allow" still refuses a structured value holding %s', async (_name, value) => {
  const error = await redactPrompt(toolTurn({ type: "json", value }) as never, {
    onUninspectable: "allow",
  }).catch((e) => e);
  expect(error).toBeInstanceOf(UninspectableContentError);
});

test("redactPrompt returns no prompt when the policy blocks", async () => {
  const result = await redactPrompt([user(text("the admin password is hunter2"))] as never);
  expect(result.blocked).toBe(true);
  expect(result.prompt).toEqual([]);
});

test("an error names the media type without its parameters", async () => {
  const error = await redactPrompt([user(file(PNG, `application/pdf; name=${SSN}.pdf`))] as never).catch((e) => e);
  expect(error.message).toContain("application/pdf");
  expect(error.message).not.toContain(SSN);
  expect(error.parts.join()).not.toContain(SSN);
});

test("redacts JSON file content written with unicode escapes", async () => {
  const escaped = `{"a":"\\u0031\\u0032\\u0033-45-6789"}`;
  const { seen } = await send([user(file(b64(escaped), "application/json"))]);
  expect(unb64(seen[0][0].content[0].data.data)).toBe(`{"a":"[REDACTED_SSN_1]"}`);
});

test("a class-instance message is refused and left unchanged", async () => {
  class Msg {
    role = "user";
    content = SSN;
  }
  const message = new Msg();
  const error = await redactPrompt([message] as never).catch((e) => e);
  expect(error).toBeInstanceOf(UninspectableContentError);
  expect(message.content).toBe(SSN);
});

class Wrapped {
  constructor(fields: object) {
    Object.assign(this, fields);
  }
}

test.each([
  ["message", new Wrapped({ role: "user", content: SSN })],
  ["part", { role: "user", content: [new Wrapped({ type: "text", text: SSN })] }],
  ["tool output", { role: "tool", content: [{ type: "tool-result", output: new Wrapped({ type: "text", value: SSN }) }] }],
  ["non-string text", { role: "user", content: [{ type: "text", text: [SSN] }] }],
  ["content output that is not a list", { role: "tool", content: [{ type: "tool-result", output: { type: "content", value: SSN } }] }],
])('"allow" still refuses a malformed %s', async (_name, message) => {
  const error = await redactPrompt([message] as never, { onUninspectable: "allow" }).catch((e) => e);
  expect(error).toBeInstanceOf(UninspectableContentError);
});

const ESC = "\\u0031\\u0032\\u0033-45-6789";
test.each([
  ["a duplicated key", `{"a":"${SSN}","a":"\\u0078"}`],
  ["a long number beside it", `{"n":12345678901234567890,"a":"${ESC}"}`],
  ["JSON that does not parse", `{"a":"${ESC}",`],
])("redacts an escaped JSON file with %s", async (_name, body) => {
  const { seen } = await send([user(file(b64(body), "application/json"))]);
  const sent = unb64(seen[0][0].content[0].data.data);
  expect(sent).toContain("[REDACTED_SSN_1]");
  expect(sent).not.toContain(SSN);
});

test("redacts escapes in an inline JSON file", async () => {
  const { prompt } = await redactPrompt([user(file({ type: "text", text: `{"a":"${ESC}"}` }, "application/json"))] as never);
  expect((prompt as any)[0].content[0].data.text).toBe(`{"a":"[REDACTED_SSN_1]"}`);
});

test("an escaped backslash is not decoded", async () => {
  const body = `{"a":"\\\\u0031","b":"${SSN}"}`;
  const { seen } = await send([user(file(b64(body), "application/json"))]);
  expect(unb64(seen[0][0].content[0].data.data)).toBe(`{"a":"\\\\u0031","b":"[REDACTED_SSN_1]"}`);
});

test.each(["\\n", "\\t", "\\r", "\\u000a"])("redacts a JSON file value right after %s", async (escape) => {
  const { seen } = await send([user(file(b64(`{"a":"ref${escape}${SSN}"}`), "application/json"))]);
  const sent = unb64(seen[0][0].content[0].data.data);
  expect(sent).toContain("[REDACTED_SSN_1]");
  expect(sent).not.toContain(SSN);
});

test('"allow" still refuses file data that is a class instance', async () => {
  const part = file(new Wrapped({ type: "text", text: SSN }), "text/plain");
  const error = await redactPrompt([user(part)] as never, { onUninspectable: "allow" }).catch((e) => e);
  expect(error).toBeInstanceOf(UninspectableContentError);
});

const failing = {
  mode: "live" as const,
  client: {
    systemOne: async (): Promise<never> => {
      throw new Error("Jev is down");
    },
  },
};

test.each([
  ["Jev fails", "Patient Jane Roe, details private", failing],
  ["the policy reroutes", "the patient was diagnosed", {}],
])("refuses by default when %s", async (_name, value, options) => {
  const { result, seen } = await send([user(text(value))], options);
  expect(result.error?.name).toBe("RedactionBlockedError");
  expect(seen).toHaveLength(0);
});

test('onReroute: "redact" forwards a rerouted prompt', async () => {
  const { seen } = await send([user(text("the patient was diagnosed"))], { onReroute: "redact" });
  expect(seen).toHaveLength(1);
});

test("an old placeholder in history never resolves to a new value", async () => {
  const history = [
    user(text("number 987-65-4321")),
    { role: "assistant", content: [{ type: "reasoning", text: "previous was [REDACTED_SSN_1]" }] },
    user(text("go")),
  ];
  const { result } = await send(history, {}, [toolCall({ id: "[REDACTED_SSN_1]" })]);
  expect(result.toolCalls[0].input).toEqual({ id: "[REDACTED_SSN_1]" });
});
