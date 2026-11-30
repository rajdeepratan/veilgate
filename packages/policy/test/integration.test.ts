import { expect, test } from "vitest";
import { redact } from "veilgate";
import { PRESETS, loadPolicy } from "../src/index.js";

test("hipaa-safe-harbor blocks a health span that balanced only reroutes", async () => {
  const text = "the patient was diagnosed with diabetes";
  const balanced = await redact(text, { policy: PRESETS["balanced"] });
  const hipaa = await redact(text, { policy: PRESETS["hipaa-safe-harbor"] });
  expect(balanced.blocked).toBe(false);
  expect(hipaa.blocked).toBe(true);
});

test("a loaded policy drives redact() end to end", async () => {
  const policy = loadPolicy(
    "name: strict-pii\nrules:\n  - { detector: direct_pii, op: gt, threshold: 0.5, action: REDACT_AND_FORWARD, placeholderType: PII }\n",
  );
  const r = await redact("My name is Alice Johnson.", { policy });
  expect(r.output).toContain("[REDACTED_PII");
});
