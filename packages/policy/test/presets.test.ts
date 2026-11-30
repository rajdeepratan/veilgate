import { expect, test } from "vitest";
import { PRESETS, getPreset } from "../src/presets.js";

test("ships the four named presets", () => {
  expect(Object.keys(PRESETS).sort()).toEqual([
    "balanced",
    "gdpr-strict",
    "hipaa-safe-harbor",
    "soc2-secrets",
  ]);
});

test("every preset has a name and at least one rule", () => {
  for (const p of Object.values(PRESETS)) {
    expect(p.name.length).toBeGreaterThan(0);
    expect(p.rules.length).toBeGreaterThan(0);
  }
});

test("hipaa-safe-harbor blocks health data at a lower threshold than balanced", () => {
  const hipaa = PRESETS["hipaa-safe-harbor"].rules.find(
    (r) => r.detector === "regulated_health_or_financial" && r.action === "BLOCK",
  );
  const balanced = PRESETS["balanced"].rules.find(
    (r) => r.detector === "regulated_health_or_financial" && r.action === "BLOCK",
  );
  expect(hipaa!.threshold).toBeLessThan(balanced!.threshold);
});

test("presets are deep-frozen and do not share core's mutable rule array", async () => {
  const { DEFAULT_POLICY } = await import("veilgate");
  expect(Object.isFrozen(PRESETS["balanced"])).toBe(true);
  expect(Object.isFrozen(PRESETS["balanced"].rules)).toBe(true);
  expect(PRESETS["balanced"].rules).not.toBe(DEFAULT_POLICY.rules);
});

test("getPreset returns a preset and throws for an unknown name", () => {
  expect(getPreset("soc2-secrets").name).toBe("soc2-secrets");
  expect(() => getPreset("nope")).toThrow(/unknown preset/i);
});
