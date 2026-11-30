# jev-redact policy preset package — Tasks

Execution: task-by-task TDD (red → green). No git commits (no-git decision carried from cycle 1);
commit steps are N/A. One Phase 6 verify + Phase 7 review at the end.

---

## Task 1: Scaffold policy package
Files: create `packages/policy/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`,
`packages/policy/src/index.ts` (temp `export const VERSION = "0.1.0";`),
`packages/policy/test/smoke.test.ts`.
Produces: a buildable/testable `@typesafe-ai/jev-redact-policy` package.

- [x] Step 1: write `test/smoke.test.ts` asserting `VERSION === "0.1.0"` (import from `../src/index.js`).
- [x] Step 2: run `pnpm -C packages/policy test` → FAILS (no package yet).
- [x] Step 3: write configs mirroring core. `package.json` name `@typesafe-ai/jev-redact-policy`,
  `type:"module"`, exports → `dist/index.js`+types, scripts `test`/`build`/`lint`; deps
  `{"@typesafe-ai/jev-redact":"workspace:*","yaml":"^2.6.0"}`; devDeps `@types/node`, `tsup`,
  `typescript`, `vitest`. tsconfig extends base with `types:["node"]`.
- [x] Step 4: `pnpm install`; `pnpm -C packages/policy test` → PASSES; `build` emits `dist/`.
- [~] Step 5: commit — N/A (no git).

## Task 2: Compliance presets
Files: create `packages/policy/src/presets.ts`, `packages/policy/test/presets.test.ts`.
Consumes: `Policy`, `DEFAULT_POLICY` from `@typesafe-ai/jev-redact`.
Produces: `PRESETS: Readonly<Record<PresetName, Policy>>`; `getPreset(name: string): Policy`;
`type PresetName = "balanced" | "gdpr-strict" | "hipaa-safe-harbor" | "soc2-secrets"`.

- [x] Step 1: write `test/presets.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { PRESETS, getPreset } from "../src/presets.js";
  test("ships the four named presets", () => {
    expect(Object.keys(PRESETS).sort()).toEqual(
      ["balanced", "gdpr-strict", "hipaa-safe-harbor", "soc2-secrets"],
    );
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
  test("getPreset throws a helpful error for an unknown name", () => {
    expect(() => getPreset("nope")).toThrow(/unknown preset/i);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `presets.ts`. `balanced` = `{ ...DEFAULT_POLICY }`; `gdpr-strict`,
  `hipaa-safe-harbor`, `soc2-secrets` as documented tunable rule sets (hipaa blocks
  `regulated_health_or_financial` at `gt 0.5`, lower than balanced's `gt 0.9`). `getPreset` looks up
  `PRESETS` and throws `Error("unknown preset \"<name>\"; valid: ...")` when missing.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 3: Validation
Files: create `packages/policy/src/validate.ts`, `packages/policy/test/validate.test.ts`.
Consumes: `Policy`, `DetectorName`, `Op`, `Action` types from `@typesafe-ai/jev-redact`.
Produces: `class PolicyValidationError extends Error`; `validatePolicy(input: unknown): Policy`
(returns a frozen, validated policy).

- [x] Step 1: write `test/validate.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { validatePolicy, PolicyValidationError } from "../src/validate.js";
  const ok = { name: "x", rules: [{ detector: "direct_pii", op: "gt", threshold: 0.8, action: "REDACT_AND_FORWARD" }] };
  test("accepts a valid policy and freezes it", () => {
    const p = validatePolicy(ok);
    expect(p.name).toBe("x");
    expect(Object.isFrozen(p)).toBe(true);
  });
  test("rejects an empty rules array", () => {
    expect(() => validatePolicy({ name: "x", rules: [] })).toThrow(PolicyValidationError);
  });
  test("rejects a bad detector, naming the rule index", () => {
    expect(() => validatePolicy({ name: "x", rules: [{ detector: "nope", op: "gt", threshold: 0.5, action: "ALLOW" }] }))
      .toThrow(/rule\[0\].*detector/i);
  });
  test("rejects a threshold out of [0,1]", () => {
    expect(() => validatePolicy({ name: "x", rules: [{ detector: "direct_pii", op: "gt", threshold: 1.5, action: "ALLOW" }] }))
      .toThrow(/threshold/i);
  });
  test("rejects a bad op and a bad action", () => {
    expect(() => validatePolicy({ name: "x", rules: [{ detector: "direct_pii", op: "~=", threshold: 0.5, action: "ALLOW" }] })).toThrow(/op/i);
    expect(() => validatePolicy({ name: "x", rules: [{ detector: "direct_pii", op: "gt", threshold: 0.5, action: "NUKE" }] })).toThrow(/action/i);
  });
  test("rejects a non-object or missing name", () => {
    expect(() => validatePolicy(null)).toThrow(PolicyValidationError);
    expect(() => validatePolicy({ rules: [] })).toThrow(/name/i);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. Sets of valid detectors/ops/actions; iterate rules; on the first failure
  throw `new PolicyValidationError("rule[<i>].<field> ...")`; deep-freeze each rule and the policy
  before returning.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 4: loadPolicy + definePolicy
Files: create `packages/policy/src/load.ts`, `packages/policy/test/load.test.ts`.
Consumes: `validatePolicy` from `validate.ts`; `getPreset` from `presets.ts`; `parse` from `yaml`.
Produces: `loadPolicy(source: string | object, opts?: { extends?: string }): Policy`;
`definePolicy(policy: Policy): Policy`.

- [x] Step 1: write `test/load.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { loadPolicy, definePolicy } from "../src/load.js";
  const yaml = `name: p\nrules:\n  - { detector: direct_pii, op: gt, threshold: 0.8, action: REDACT_AND_FORWARD }\n`;
  const json = '{"name":"p","rules":[{"detector":"direct_pii","op":"gt","threshold":0.8,"action":"REDACT_AND_FORWARD"}]}';
  const obj = { name: "p", rules: [{ detector: "direct_pii", op: "gt", threshold: 0.8, action: "REDACT_AND_FORWARD" }] };
  test("YAML, JSON and object sources load to the same policy", () => {
    expect(loadPolicy(yaml)).toEqual(loadPolicy(json));
    expect(loadPolicy(json)).toEqual(loadPolicy(obj));
  });
  test("extends inherits preset rules then appends the policy's own", () => {
    const p = loadPolicy("name: x\nextends: gdpr-strict\nrules:\n  - { detector: credentials_or_secrets, op: gt, threshold: 0.4, action: BLOCK }\n");
    expect(p.rules.length).toBeGreaterThan(1);
    expect(p.rules.at(-1)).toMatchObject({ detector: "credentials_or_secrets", threshold: 0.4, action: "BLOCK" });
  });
  test("extends an unknown preset throws", () => {
    expect(() => loadPolicy("name: x\nextends: nope\nrules: []\n")).toThrow(/unknown preset/i);
  });
  test("definePolicy validates", () => {
    expect(() => definePolicy({ name: "x", rules: [] } as never)).toThrow();
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. `loadPolicy`: if string → `parse()` (handles YAML and JSON); if it has
  `extends`, resolve via `getPreset`, merge `[...base.rules, ...(own.rules ?? [])]` under the new
  name; `validatePolicy` the result. `definePolicy` = `validatePolicy`.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 5: Public surface + integration
Files: rewrite `packages/policy/src/index.ts`; create `packages/policy/test/integration.test.ts`.
Consumes: everything above; `redact` from `@typesafe-ai/jev-redact`.
Produces: `index.ts` re-exports `PRESETS`, `getPreset`, `loadPolicy`, `definePolicy`,
`validatePolicy`, `PolicyValidationError`, `PresetName`, `VERSION`.

- [x] Step 1: write `test/integration.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { redact } from "@typesafe-ai/jev-redact";
  import { PRESETS } from "../src/index.js";
  test("hipaa-safe-harbor blocks a health span that balanced only reroutes", async () => {
    const text = "the patient was diagnosed with diabetes";
    const balanced = await redact(text, { policy: PRESETS["balanced"] });
    const hipaa = await redact(text, { policy: PRESETS["hipaa-safe-harbor"] });
    expect(balanced.blocked).toBe(false);
    expect(hipaa.blocked).toBe(true);
  });
  ```
- [x] Step 2: run → FAILS (index doesn't export PRESETS yet).
- [x] Step 3: rewrite `index.ts` with the re-exports and `VERSION`.
- [x] Step 4: run → PASSES; then full `pnpm -C packages/policy test` and `pnpm -r build`.
- [~] Step 5: commit — N/A.
