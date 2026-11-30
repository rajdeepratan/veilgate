import { expect, test } from "vitest";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { withRedaction, RedactionBlockedError } from "../src/index.js";
import { PRESETS } from "veilgate-policy";

const model = {
  invoke: async () => new AIMessage("should not happen"),
};

test("hipaa-safe-harbor blocks health data at the runnable", async () => {
  const safe = withRedaction(model as never, { policy: PRESETS["hipaa-safe-harbor"] });
  await expect(
    safe.invoke([new HumanMessage("the patient was diagnosed with diabetes")]),
  ).rejects.toBeInstanceOf(RedactionBlockedError);
});
