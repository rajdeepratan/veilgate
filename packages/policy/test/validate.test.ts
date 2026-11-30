import { expect, test } from "vitest";
import { validatePolicy, PolicyValidationError } from "../src/validate.js";

const ok = {
  name: "x",
  rules: [{ detector: "direct_pii", op: "gt", threshold: 0.8, action: "REDACT_AND_FORWARD" }],
};

test("accepts a valid policy and freezes it", () => {
  const p = validatePolicy(ok);
  expect(p.name).toBe("x");
  expect(Object.isFrozen(p)).toBe(true);
});

test("rejects an empty rules array", () => {
  expect(() => validatePolicy({ name: "x", rules: [] })).toThrow(PolicyValidationError);
});

test("rejects a bad detector, naming the rule index", () => {
  expect(() =>
    validatePolicy({ name: "x", rules: [{ detector: "nope", op: "gt", threshold: 0.5, action: "ALLOW" }] }),
  ).toThrow(/rule\[0\].*detector/i);
});

test("rejects a threshold out of [0,1]", () => {
  expect(() =>
    validatePolicy({ name: "x", rules: [{ detector: "direct_pii", op: "gt", threshold: 1.5, action: "ALLOW" }] }),
  ).toThrow(/threshold/i);
});

test("rejects a bad op and a bad action", () => {
  expect(() =>
    validatePolicy({ name: "x", rules: [{ detector: "direct_pii", op: "~=", threshold: 0.5, action: "ALLOW" }] }),
  ).toThrow(/op/i);
  expect(() =>
    validatePolicy({ name: "x", rules: [{ detector: "direct_pii", op: "gt", threshold: 0.5, action: "NUKE" }] }),
  ).toThrow(/action/i);
});

test("rejects a non-object or a missing name", () => {
  expect(() => validatePolicy(null)).toThrow(PolicyValidationError);
  expect(() => validatePolicy({ rules: [] })).toThrow(/name/i);
});
