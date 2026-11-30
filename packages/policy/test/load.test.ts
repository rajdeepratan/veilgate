import { expect, test } from "vitest";
import { loadPolicy, definePolicy } from "../src/load.js";

const yaml =
  "name: p\nrules:\n  - { detector: direct_pii, op: gt, threshold: 0.8, action: REDACT_AND_FORWARD }\n";
const json =
  '{"name":"p","rules":[{"detector":"direct_pii","op":"gt","threshold":0.8,"action":"REDACT_AND_FORWARD"}]}';
const obj = {
  name: "p",
  rules: [{ detector: "direct_pii", op: "gt", threshold: 0.8, action: "REDACT_AND_FORWARD" }],
};

test("YAML, JSON and object sources load to the same policy", () => {
  expect(loadPolicy(yaml)).toEqual(loadPolicy(json));
  expect(loadPolicy(json)).toEqual(loadPolicy(obj));
});

test("extends inherits preset rules then appends the policy's own", () => {
  const p = loadPolicy(
    "name: x\nextends: gdpr-strict\nrules:\n  - { detector: credentials_or_secrets, op: gt, threshold: 0.4, action: BLOCK }\n",
  );
  expect(p.rules.length).toBeGreaterThan(1);
  expect(p.rules.at(-1)).toMatchObject({
    detector: "credentials_or_secrets",
    threshold: 0.4,
    action: "BLOCK",
  });
});

test("extends via options works the same as the inline key", () => {
  const p = loadPolicy({ name: "x", rules: [] }, { extends: "soc2-secrets" });
  expect(p.name).toBe("x");
  expect(p.rules.length).toBeGreaterThan(0);
});

test("extends an unknown preset throws", () => {
  expect(() => loadPolicy("name: x\nextends: nope\nrules: []\n")).toThrow(/unknown preset/i);
});

test("definePolicy validates", () => {
  expect(() => definePolicy({ name: "x", rules: [] } as never)).toThrow();
});
