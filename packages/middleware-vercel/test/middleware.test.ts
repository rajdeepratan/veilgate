import { expect, test } from "vitest";
import { RedactionBlockedError } from "../src/errors.js";
import { createRedactionMiddleware } from "../src/middleware.js";

const textOf = (prompt: any[]) =>
  prompt
    .map((m) =>
      typeof m.content === "string"
        ? m.content
        : m.content.map((p: any) => p.text ?? "").join(""),
    )
    .join(" ");

function fakeModel(capture: { prompt?: unknown }) {
  return {
    specificationVersion: "v2",
    provider: "fake",
    modelId: "fake",
    async doGenerate(opts: any) {
      capture.prompt = opts.prompt;
      return {
        content: [{ type: "text", text: `echo: ${textOf(opts.prompt)}` }],
        finishReason: "stop",
        usage: { inputTokens: 1, outputTokens: 1 },
        warnings: [],
      };
    },
  };
}

const params = (text: string) => ({
  prompt: [{ role: "user", content: [{ type: "text", text }] }],
});

test("model receives the redacted prompt; result text is re-hydrated", async () => {
  const capture: { prompt?: unknown } = {};
  const model = fakeModel(capture);
  const mw = createRedactionMiddleware();
  const p = params("My name is Alice Johnson.");
  const result: any = await mw.wrapGenerate!({
    model: model as any,
    params: p as any,
    doGenerate: (async () => model.doGenerate(p)) as any,
    doStream: (async () => ({})) as any,
  });
  expect(JSON.stringify(capture.prompt)).toContain("[REDACTED_PII");
  expect(JSON.stringify(capture.prompt)).not.toContain("Alice Johnson");
  const out = result.content.find((c: any) => c.type === "text").text;
  expect(out).toContain("Alice Johnson");
});

test("a blocked prompt throws and the model is never called", async () => {
  let called = false;
  const model = {
    ...fakeModel({}),
    doGenerate: async () => {
      called = true;
      return { content: [], finishReason: "stop", usage: {}, warnings: [] };
    },
  };
  const mw = createRedactionMiddleware();
  const p = params("the admin password is hunter2");
  await expect(
    mw.wrapGenerate!({
      model: model as any,
      params: p as any,
      doGenerate: (async () => model.doGenerate()) as any,
      doStream: (async () => ({})) as any,
    }),
  ).rejects.toBeInstanceOf(RedactionBlockedError);
  expect(called).toBe(false);
});

test("streaming is refused rather than silently bypassing redaction", async () => {
  const mw = createRedactionMiddleware();
  const p = params("My name is Alice Johnson.");
  await expect(
    mw.wrapStream!({
      model: fakeModel({}) as any,
      params: p as any,
      doGenerate: (async () => ({})) as any,
      doStream: (async () => ({})) as any,
    }),
  ).rejects.toThrow(/stream/i);
});

test("non-text result parts pass through unchanged", async () => {
  const model = {
    ...fakeModel({}),
    doGenerate: async (opts: any) => ({
      content: [
        { type: "text", text: `re ${textOf(opts.prompt)}` },
        { type: "tool-call", toolCallId: "1", toolName: "x", input: "{}" },
      ],
      finishReason: "stop",
      usage: {},
      warnings: [],
    }),
  };
  const mw = createRedactionMiddleware();
  const p = params("My name is Alice Johnson.");
  const result: any = await mw.wrapGenerate!({
    model: model as any,
    params: p as any,
    doGenerate: (async () => model.doGenerate(p)) as any,
    doStream: (async () => ({})) as any,
  });
  expect(result.content[1]).toEqual({ type: "tool-call", toolCallId: "1", toolName: "x", input: "{}" });
});
