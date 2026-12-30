import { generateText, jsonSchema, stepCountIs, tool, wrapLanguageModel } from "ai";
import { describe, expect, test } from "vitest";
import { Vault } from "veilgate";
import { createRedactionMiddleware, redactPrompt } from "../src/index.js";
import { rehydrateContent } from "../src/reply.js";

// SSN- and card-shaped values are detected by the local regex, so no evaluator is involved.
const SSN = "123-45-6789";
const CARD = 4111111111111111;

const toolCall = (input: string) => ({
  type: "tool-call" as const,
  toolCallId: "call-7",
  toolName: "lookup",
  input,
});

/** Restore one tool call's arguments against a vault holding `originals`, in order. */
function restoreArgs(input: string, ...originals: string[]) {
  const vault = new Vault();
  for (const original of originals) vault.store(original, "PII");
  return (rehydrateContent([toolCall(input)], vault)[0] as { input: string }).input;
}

const parsed = (input: string, ...originals: string[]) =>
  JSON.parse(restoreArgs(input, ...originals));

describe("arguments in the reply", () => {
  test("restores values at any depth and keeps other types", () => {
    const input = JSON.stringify({ a: { b: ["[REDACTED_PII_1]", 5, true, null] } });
    expect(parsed(input, SSN)).toEqual({ a: { b: [SSN, 5, true, null] } });
  });

  test("restores a key", () => {
    expect(parsed('{"[REDACTED_PII_1]":1}', SSN)).toEqual({ [SSN]: 1 });
  });

  test.each([
    ["double quotes", 'say "hi"'],
    ["backslashes", "C:\\temp\\new"],
    ["line breaks and tabs", "line one\nline two\tend"],
    ["replacement patterns", "$& $1 $$"],
    ["non-ASCII text", "Zoë 名前 🙂"],
  ])("keeps the JSON valid when the original has %s", (_name, original) => {
    expect(parsed('{"v":"[REDACTED_PII_1]"}', original)).toEqual({ v: original });
  });

  test("restores several placeholders in one string", () => {
    expect(parsed('{"v":"[REDACTED_PII_1] and [REDACTED_PII_2]"}', "a", "b")).toEqual({
      v: "a and b",
    });
  });

  test("does not confuse number 1 with number 10", () => {
    const originals = Array.from({ length: 10 }, (_, i) => `value-${i + 1}`);
    expect(parsed('{"v":["[REDACTED_PII_1]","[REDACTED_PII_10]"]}', ...originals)).toEqual({
      v: ["value-1", "value-10"],
    });
  });

  test.each([
    ["a string", '"[REDACTED_PII_1]"', SSN],
    ["an array", '["[REDACTED_PII_1]"]', [SSN]],
  ])("restores arguments that are %s at the top level", (_name, input, expected) => {
    expect(parsed(input, SSN)).toEqual(expected);
  });

  test("leaves an unknown placeholder alone", () => {
    expect(parsed('{"v":"[REDACTED_PII_9]"}', SSN)).toEqual({ v: "[REDACTED_PII_9]" });
  });

  test.each([
    ["empty", ""],
    ["without placeholders", '{ "n" : 12345678901234567890 }'],
  ])("returns arguments that are %s exactly as sent", (_name, input) => {
    expect(restoreArgs(input, SSN)).toBe(input);
  });

  test("falls back to text replacement when the arguments are not JSON", () => {
    expect(restoreArgs('{"v": [REDACTED_PII_1]', SSN)).toBe(`{"v": ${SSN}`);
  });

  test("keeps the call id and tool name, and does not mutate the reply", () => {
    const vault = new Vault();
    vault.store(SSN, "SSN");
    const content = [toolCall('{"v":"[REDACTED_SSN_1]"}')];
    const [part] = rehydrateContent(content, vault);
    expect(part).toMatchObject({ toolCallId: "call-7", toolName: "lookup" });
    expect(content[0]!.input).toBe('{"v":"[REDACTED_SSN_1]"}');
  });
});

describe("arguments sent to the model", () => {
  const send = async (input: unknown, output: unknown = "done") => {
    const { prompt, vault } = await redactPrompt([
      { role: "assistant", content: [{ ...toolCall(""), input }] },
      {
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: "call-7",
            toolName: "lookup",
            output: { type: "json", value: output },
          },
        ],
      },
    ] as never);
    const messages = prompt as any[];
    return {
      vault,
      input: messages[0].content[0].input,
      output: messages[1].content[0].output.value,
    };
  };

  test("redacts strings and card numbers, and keeps other types", async () => {
    const sent = await send({ id: SSN, card: CARD, n: 5, ok: false, none: null });
    expect(sent.input).toEqual({
      id: "[REDACTED_SSN_1]",
      card: "[REDACTED_CREDIT_CARD_1]",
      n: 5,
      ok: false,
      none: null,
    });
  });

  test("a repeated value gets a new placeholder each time, and both restore", async () => {
    const sent = await send({ id: SSN }, { id: SSN });
    expect([sent.input.id, sent.output.id]).toEqual(["[REDACTED_SSN_1]", "[REDACTED_SSN_2]"]);
    expect([sent.vault.get(sent.input.id), sent.vault.get(sent.output.id)]).toEqual([SSN, SSN]);
  });
});

test("a tool receives the original values, and the next turn redacts them again", async () => {
  const seen: unknown[] = [];
  const received: unknown[] = [];
  const model: any = {
    specificationVersion: "v4",
    provider: "fake",
    modelId: "fake",
    supportedUrls: {},
    async doGenerate(options: any) {
      seen.push(options.prompt);
      const first = seen.length === 1;
      return {
        content: first
          ? [toolCall('{"id":"[REDACTED_SSN_1]","note":"ssn [REDACTED_SSN_1]"}')]
          : [{ type: "text", text: "done" }],
        finishReason: { unified: first ? "tool-calls" : "stop", raw: "x" },
        usage: { inputTokens: { total: 1 }, outputTokens: { total: 1 } },
        warnings: [],
      };
    },
  };
  await generateText({
    model: wrapLanguageModel({ model, middleware: createRedactionMiddleware() }),
    prompt: `look up ${SSN}`,
    stopWhen: stepCountIs(2),
    tools: {
      lookup: tool({
        inputSchema: jsonSchema<object>({ type: "object" }),
        execute: async (input) => {
          received.push(input);
          return "ok";
        },
      }),
    },
  });
  expect(received).toEqual([{ id: SSN, note: `ssn ${SSN}` }]);
  expect(seen).toHaveLength(2);
  expect(JSON.stringify(seen)).not.toContain(SSN);
});

describe("JSON nested in a string argument", () => {
  const original = 'say "hi" \\ bye';
  const body = (args: string): string => JSON.parse(args).body;

  test("stays valid when the original has quotes and backslashes", () => {
    const input = JSON.stringify({ body: JSON.stringify({ note: "[REDACTED_PII_1]" }) });
    expect(JSON.parse(body(restoreArgs(input, original)))).toEqual({ note: original });
  });

  test("stays valid two levels deep", () => {
    const inner = JSON.stringify([JSON.stringify({ note: "[REDACTED_PII_1]" })]);
    const out = body(restoreArgs(JSON.stringify({ body: inner }), original));
    expect(JSON.parse(JSON.parse(out)[0])).toEqual({ note: original });
  });

  test("keeps its layout and large integers, and restores keys", () => {
    const inner = '{\n  "[REDACTED_PII_1]": "x",\n  "n": 12345678901234567890\n}';
    const out = body(restoreArgs(JSON.stringify({ body: inner }), SSN));
    expect(out).toBe(inner.replace("[REDACTED_PII_1]", SSN));
  });

  test("handles a very large nested string", () => {
    const filler = "a\n".repeat(5_000_000);
    const input = JSON.stringify({ body: JSON.stringify({ x: filler + "[REDACTED_PII_1]" }) });
    expect(JSON.parse(body(restoreArgs(input, original))).x).toBe(filler + original);
  });

  test("is treated as plain text when it is not JSON", () => {
    const input = JSON.stringify({ body: '{"note": [REDACTED_PII_1]' });
    expect(body(restoreArgs(input, 'a "b"'))).toBe('{"note": a "b"');
  });
});

describe("redacted numbers", () => {
  const DIGITS = String(CARD);
  const restore = (args: unknown, schema: unknown, original = DIGITS, name = "lookup") => {
    const vault = new Vault();
    vault.store(original, "CREDIT_CARD");
    const tools = [{ type: "function" as const, name, inputSchema: schema as object }];
    const [part] = rehydrateContent([toolCall(JSON.stringify(args))], vault, tools);
    return JSON.parse((part as { input: string }).input);
  };
  const P = "[REDACTED_CREDIT_CARD_1]";
  const object = (card: unknown) => ({ type: "object", properties: { card } });

  test.each([
    ["number", { type: "number" }],
    ["integer", { type: "integer" }],
    ["a nullable number", { type: ["number", "null"] }],
    ["a number or null", { anyOf: [{ type: "number" }, { type: "null" }] }],
  ])("come back as a number when the schema says %s", (_name, card) => {
    expect(restore({ card: P }, object(card))).toEqual({ card: CARD });
  });

  test.each([
    ["a string", { type: "string" }],
    ["a string or a number", { anyOf: [{ type: "string" }, { type: "number" }] }],
    ["untyped", {}],
    ["a number or a string enum", { anyOf: [{ type: "number" }, { enum: [DIGITS, "x"] }] }],
    ["a number or a string const", { anyOf: [{ type: "number" }, { const: DIGITS }] }],
    ["a number or anything", { anyOf: [{ type: "number" }, {}] }],
  ])("stay a string when the schema says %s", (_name, card) => {
    expect(restore({ card: P }, object(card))).toEqual({ card: DIGITS });
  });

  test("follow arrays, additionalProperties and $ref", () => {
    const schema = {
      type: "object",
      properties: { rows: { type: "array", items: { $ref: "#/$defs/row" } } },
      $defs: { row: { type: "object", additionalProperties: { type: "integer" } } },
    };
    expect(restore({ rows: [{ any: P }] }, schema)).toEqual({ rows: [{ any: CARD }] });
  });

  test("follow patternProperties before additionalProperties", () => {
    const schema = {
      type: "object",
      patternProperties: { "^s_": { type: "string" }, "^n_": { type: "number" } },
      additionalProperties: { type: "number" },
    };
    expect(restore({ s_x: P, n_x: P, x: P }, schema)).toEqual({ s_x: DIGITS, n_x: CARD, x: CARD });
  });

  test.each([
    ["only valid without the u flag", "^a\\-b$", CARD],
    ["not a regular expression", "(", DIGITS],
  ])("accept a pattern that is %s", (_name, pattern, expected) => {
    const schema = {
      type: "object",
      patternProperties: { [pattern]: { type: "number" } },
      additionalProperties: { type: "number" },
    };
    expect(restore({ "a-b": P }, schema)).toEqual({ "a-b": expected });
  });

  test.each([
    ["the root", { type: "object", properties: { card: { type: "number" }, next: { $ref: "#" } } }],
    [
      "a union member",
      {
        type: "object",
        properties: {
          next: { $ref: "#/properties/other/anyOf/0" },
          other: { anyOf: [{ type: "object", properties: { card: { type: "number" } } }] },
        },
      },
    ],
    [
      "an encoded name",
      {
        type: "object",
        properties: { next: { $ref: "#/$defs/a%20b" } },
        $defs: { "a b": { type: "object", properties: { card: { type: "number" } } } },
      },
    ],
  ])("follow a $ref to %s", (_name, schema) => {
    expect(restore({ next: { card: P } }, schema)).toEqual({ next: { card: CARD } });
  });

  test("stay a string when an integer is wanted and the original has a fraction", () => {
    expect(restore({ card: P }, object({ type: "integer" }), "1.5")).toEqual({ card: "1.5" });
  });

  test("give up quickly on a schema that branches without end", () => {
    const $defs: Record<string, unknown> = { d22: { type: "number" } };
    for (let i = 0; i < 22; i++) {
      const next = { $ref: `#/$defs/d${i + 1}` };
      $defs[`d${i}`] = { anyOf: [next, next] };
    }
    const started = Date.now();
    expect(restore({ card: P }, { ...object({ $ref: "#/$defs/d0" }), $defs })).toEqual({
      card: DIGITS,
    });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("stay a string when allOf narrows a number to an integer and it has a fraction", () => {
    const card = { allOf: [{ type: "number" }, { type: "integer" }] };
    expect(restore({ card: P }, object(card), "1.5")).toEqual({ card: "1.5" });
  });

  test("survive a schema that refers to itself", () => {
    const schema = { $ref: "#/$defs/a", $defs: { a: { $ref: "#/$defs/a" } } };
    expect(restore({ card: P }, schema)).toEqual({ card: DIGITS });
  });

  test.each([
    ["has separators", "4111 1111 1111 1111"],
    ["has leading zeros", "00123"],
    ["is too large to hold exactly", "12345678901234567890"],
    ["is not finite", "Infinity"],
  ])("stay a string when the original %s", (_name, original) => {
    expect(restore({ card: P }, object({ type: "number" }), original)).toEqual({ card: original });
  });

  test("leave a number the model wrote as text alone", () => {
    expect(restore({ card: "42" }, object({ type: "number" }))).toEqual({ card: "42" });
  });

  test("stay a string when the schema belongs to another tool", () => {
    expect(restore({ card: P }, object({ type: "number" }), DIGITS, "other")).toEqual({
      card: DIGITS,
    });
  });
});

test("a tool with a numeric schema receives a number, redacted again next turn", async () => {
  const seen: unknown[] = [];
  const received: unknown[] = [];
  const model: any = {
    specificationVersion: "v4",
    provider: "fake",
    modelId: "fake",
    supportedUrls: {},
    async doGenerate(options: any) {
      seen.push(options.prompt);
      const first = seen.length === 1;
      return {
        content: first
          ? [toolCall('{"card":"[REDACTED_CREDIT_CARD_1]"}')]
          : [{ type: "text", text: "done" }],
        finishReason: { unified: first ? "tool-calls" : "stop", raw: "x" },
        usage: { inputTokens: { total: 1 }, outputTokens: { total: 1 } },
        warnings: [],
      };
    },
  };
  await generateText({
    model: wrapLanguageModel({ model, middleware: createRedactionMiddleware() }),
    prompt: `card ${CARD}`,
    stopWhen: stepCountIs(2),
    tools: {
      lookup: tool({
        inputSchema: jsonSchema<object>({
          type: "object",
          properties: { card: { type: "number" } },
        }),
        execute: async (input) => {
          received.push(input);
          return "ok";
        },
      }),
    },
  });
  expect(received).toEqual([{ card: CARD }]);
  expect(seen).toHaveLength(2);
  expect(JSON.stringify(seen)).not.toContain(String(CARD));
});

// Known gaps. Each states the wanted behaviour and is expected to fail until it is fixed.
describe("known gaps", () => {
  test.fails("restores a placeholder the model wrote with \\u escapes", () => {
    expect(parsed('{"v":"\\u005bREDACTED_PII_1\\u005d"}', SSN)).toEqual({ v: SSN });
  });

  test.fails("keeps a very large integer next to a placeholder", () => {
    const out = restoreArgs('{"v":"[REDACTED_PII_1]","n":12345678901234567890}', SSN);
    expect(out).toContain("12345678901234567890");
  });
});
