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

// Known gaps. Each states the wanted behaviour and is expected to fail until it is fixed.
describe("known gaps", () => {
  test.fails("restores a placeholder the model wrote with \\u escapes", () => {
    expect(parsed('{"v":"\\u005bREDACTED_PII_1\\u005d"}', SSN)).toEqual({ v: SSN });
  });

  test.fails("keeps JSON nested inside a string argument valid", () => {
    const input = JSON.stringify({ body: JSON.stringify({ note: "[REDACTED_PII_1]" }) });
    expect(JSON.parse(parsed(input, 'say "hi"').body)).toEqual({ note: 'say "hi"' });
  });

  test.fails("gives a redacted number back to the tool as a number", async () => {
    const { vault } = await redactPrompt([
      { role: "user", content: [{ type: "text", text: `card ${CARD}` }] },
    ] as never);
    const [part] = rehydrateContent([toolCall('{"card":"[REDACTED_CREDIT_CARD_1]"}')], vault);
    expect(JSON.parse((part as { input: string }).input)).toEqual({ card: CARD });
  });

  test.fails("keeps a very large integer next to a placeholder", () => {
    const out = restoreArgs('{"v":"[REDACTED_PII_1]","n":12345678901234567890}', SSN);
    expect(out).toContain("12345678901234567890");
  });
});
