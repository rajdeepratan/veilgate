import { expect, test } from "vitest";
import { evaluate } from "../src/policy/engine.js";
import { DEFAULT_POLICY } from "../src/policy/presets.js";
import type { DetectorResult, Policy } from "../src/types.js";

const base: DetectorResult = {
  direct_pii: 0,
  contextual_quasi_identifier: 0,
  credentials_or_secrets: 0,
  regulated_health_or_financial: 0,
  sensitivity_severity: 0,
};

test("all-low detectors -> ALLOW with no rule", () => {
  const r = evaluate(base, DEFAULT_POLICY);
  expect(r.action).toBe("ALLOW");
  expect(r.rule).toBeUndefined();
});

test("high direct PII -> REDACT_AND_FORWARD", () => {
  expect(evaluate({ ...base, direct_pii: 0.93 }, DEFAULT_POLICY).action).toBe(
    "REDACT_AND_FORWARD",
  );
});

test("mid contextual -> REROUTE_LOCAL", () => {
  expect(
    evaluate({ ...base, contextual_quasi_identifier: 0.4 }, DEFAULT_POLICY).action,
  ).toBe("REROUTE_LOCAL");
});

test("credentials 0.95 -> BLOCK wins over its own REDACT rule (priority)", () => {
  expect(evaluate({ ...base, credentials_or_secrets: 0.95 }, DEFAULT_POLICY).action).toBe(
    "BLOCK",
  );
});

test("the returned rule is the one that set the winning action", () => {
  const r = evaluate({ ...base, direct_pii: 0.93 }, DEFAULT_POLICY);
  expect(r.rule?.detector).toBe("direct_pii");
  expect(r.rule?.action).toBe("REDACT_AND_FORWARD");
});

test("operators compare as specified", () => {
  const policy: Policy = {
    name: "test",
    rules: [{ detector: "direct_pii", op: "gte", threshold: 0.5, action: "REROUTE_LOCAL" }],
  };
  expect(evaluate({ ...base, direct_pii: 0.5 }, policy).action).toBe("REROUTE_LOCAL");
  expect(evaluate({ ...base, direct_pii: 0.49 }, policy).action).toBe("ALLOW");
});
