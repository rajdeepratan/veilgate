import { expect, test } from "vitest";
import { createRedactionMiddleware, RedactionBlockedError } from "../src/index.js";
import { PRESETS } from "veilgate-policy";

const model = {
  specificationVersion: "v2",
  provider: "fake",
  modelId: "fake",
  async doGenerate() {
    return { content: [], finishReason: "stop", usage: {}, warnings: [] };
  },
};

const params = (text: string) => ({
  prompt: [{ role: "user", content: [{ type: "text", text }] }],
});

test("hipaa-safe-harbor blocks health data at the middleware", async () => {
  const mw = createRedactionMiddleware({ policy: PRESETS["hipaa-safe-harbor"] });
  const p = params("the patient was diagnosed with diabetes");
  await expect(
    mw.wrapGenerate!({
      model: model as any,
      params: p as any,
      doGenerate: (async () => model.doGenerate()) as any,
      doStream: (async () => ({})) as any,
    }),
  ).rejects.toBeInstanceOf(RedactionBlockedError);
});
