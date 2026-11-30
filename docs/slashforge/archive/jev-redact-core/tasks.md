# jev-redact core engine (mock-first) — Tasks

Execution: task-by-task, TDD (red → green) per task, `tasks.md` boxes flipped as they land. One
Phase 6 verify + Phase 7 review at the end over the whole package.

---

## Task 1: Workspace + core package scaffold
Files: create `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`,
`.env.example`, `packages/core/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`,
`packages/core/src/index.ts` (temporary `export const VERSION = "0.0.0";`),
`packages/core/test/smoke.test.ts`
Produces: a workspace where `pnpm install`, `pnpm test`, `pnpm build` run against `@typesafe-ai/jev-redact`.

- [x] Step 1: write `packages/core/test/smoke.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { VERSION } from "../src/index.js";
  test("package exports a version", () => { expect(VERSION).toBe("0.0.0"); });
  ```
- [x] Step 2: run `pnpm -C packages/core test` → FAILS (no package/deps yet).
- [x] Step 3: write the root + package configs. `packages/core/package.json` name
  `@typesafe-ai/jev-redact`, `type:"module"`, `exports` → `dist/index.js` + types, scripts
  `test:"vitest run"`, `build:"tsup"`, `lint:"tsc --noEmit"`. Dev deps: `typescript`, `vitest`,
  `tsup`. Dep: `@typesafe-ai/sdk`. Root scripts fan out with `pnpm -r`.
- [x] Step 4: `pnpm install` then `pnpm -C packages/core test` → PASSES. `pnpm -C packages/core build` emits `dist/`.
- [~] Step 5: commit `chore: scaffold pnpm workspace and core package`. (skipped: no-git decision, Phase 4)

## Task 2: Shared types
Files: create `packages/core/src/types.ts`, `packages/core/test/types.test.ts`
Produces: `Action`, `ACTION_PRIORITY`, `Payload`, `ChatMessage`, `PayloadFormat`, `Mode`, `Span`,
`DetectorName`, `DetectorResult`, `Op`, `PolicyRule`, `Policy`, `Decision`, `RedactStats`,
`RedactResult`, `JevConfig`, `RedactOptions`. (Exact shapes in `plan.md` discussion / below.)

- [x] Step 1: write `test/types.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { ACTION_PRIORITY } from "../src/types.js";
  test("action priority orders BLOCK highest, ALLOW lowest", () => {
    expect(ACTION_PRIORITY.BLOCK).toBeGreaterThan(ACTION_PRIORITY.REDACT_AND_FORWARD);
    expect(ACTION_PRIORITY.REDACT_AND_FORWARD).toBeGreaterThan(ACTION_PRIORITY.REROUTE_LOCAL);
    expect(ACTION_PRIORITY.REROUTE_LOCAL).toBeGreaterThan(ACTION_PRIORITY.ALLOW);
  });
  ```
- [x] Step 2: run → FAILS (no types.ts).
- [x] Step 3: write `types.ts` with the interfaces and
  `export const ACTION_PRIORITY = { ALLOW:0, REROUTE_LOCAL:1, REDACT_AND_FORWARD:2, BLOCK:3 } as const;`
  `DetectorResult` = the five detector keys → `number`. `Span = { id:string; text:string; path:string }`.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit `feat(core): shared pipeline types`. (skipped: no-git decision, Phase 4)

## Task 3: Span chunker
Files: create `packages/core/src/chunker/index.ts`, `packages/core/test/chunker.test.ts`
Consumes: `Span`, `Payload`, `PayloadFormat` from `types.ts`.
Produces: `inferFormat(payload): PayloadFormat`; `chunk(payload, format?): ChunkResult` where
`ChunkResult = { spans: Span[]; format: PayloadFormat; rebuild(replacements: Map<string,string>): Payload }`.

- [x] Step 1: write `test/chunker.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { chunk, inferFormat } from "../src/chunker/index.js";
  test("text splits into sentence spans and rebuilds identically", () => {
    const r = chunk("Alice lives in Austin. She pays with card.");
    expect(r.format).toBe("text");
    expect(r.spans).toHaveLength(2);
    expect(r.rebuild(new Map())).toBe("Alice lives in Austin. She pays with card.");
  });
  test("text rebuild replaces one span by id", () => {
    const r = chunk("Alice lives in Austin. She pays with card.");
    const out = r.rebuild(new Map([[r.spans[0].id, "[REDACTED_PII_1]"]]));
    expect(out).toBe("[REDACTED_PII_1] She pays with card.");
  });
  test("chat splits into one span per message", () => {
    const r = chunk([{ role:"user", content:"hi" }, { role:"assistant", content:"hello" }]);
    expect(r.format).toBe("chat");
    expect(r.spans.map(s=>s.text)).toEqual(["hi","hello"]);
    const out = r.rebuild(new Map([[r.spans[1].id, "HELLO"]])) as any[];
    expect(out[1].content).toBe("HELLO");
  });
  test("json splits string field values and rebuilds shape", () => {
    const r = chunk({ name:"Bob", age:30, note:"secret" });
    expect(r.format).toBe("json");
    expect(r.spans.map(s=>s.text).sort()).toEqual(["Bob","secret"]);
    const byText = (t:string)=>r.spans.find(s=>s.text===t)!.id;
    const out = r.rebuild(new Map([[byText("secret"), "[X]"]])) as any;
    expect(out).toEqual({ name:"Bob", age:30, note:"[X]" });
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. `inferFormat`: array of `{role,content}` → `chat`; non-null object → `json`;
  else `text`. `chunk`: text → split on sentence boundary regex capturing offsets `(start,end)`;
  json → walk object, one span per string value, `path` = dotted/bracket locator; chat → one span
  per message `content`, `path` = `[i].content`. `rebuild` closes over the original + span offsets/paths
  and applies `replacements` (default = original span text).
- [x] Step 4: run → PASSES.
- [~] Step 5: commit `feat(core): multi-format span chunker with rebuild`. (skipped: no-git decision, Phase 4)

## Task 4: Regex fast-path + Luhn
Files: create `packages/core/src/regex/patterns.ts`, `packages/core/src/regex/index.ts`,
`packages/core/test/regex.test.ts`
Consumes: nothing beyond stdlib.
Produces: `luhnValid(digits: string): boolean`; `scanText(text: string): RegexMatch[]` where
`RegexMatch = { type: string; value: string; index: number }`. Types: `AWS_KEY`, `GCP_KEY`,
`AZURE_KEY`, `JWT`, `SSN`, `CREDIT_CARD`.

- [x] Step 1: write `test/regex.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { scanText, luhnValid } from "../src/regex/index.js";
  const types = (t:string) => scanText(t).map(m=>m.type);
  test("detects AWS access key id", () => {
    expect(types("key AKIAIOSFODNN7EXAMPLE here")).toContain("AWS_KEY");
  });
  test("detects a JWT", () => {
    const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-DEF_123";
    expect(types(`token ${jwt}`)).toContain("JWT");
  });
  test("detects a standard SSN", () => {
    expect(types("ssn 123-45-6789")).toContain("SSN");
  });
  test("Luhn-valid card matches, Luhn-invalid 16-digit does not", () => {
    expect(luhnValid("4242424242424242")).toBe(true);
    expect(types("pay 4242 4242 4242 4242")).toContain("CREDIT_CARD");
    expect(types("id 1234 5678 9012 3456")).not.toContain("CREDIT_CARD");
  });
  test("benign UUID and order id are not flagged", () => {
    expect(scanText("order 550e8400-e29b-41d4-a716-446655440000 #ORD-10294")).toEqual([]);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement patterns (AWS `AKIA[0-9A-Z]{16}`, JWT three base64url segments, SSN
  `\b\d{3}-\d{2}-\d{4}\b`, card = 13–16 digit groups then `luhnValid` on stripped digits, GCP
  `AIza[0-9A-Za-z\-_]{35}`, Azure client-secret-ish guarded). `scanText` runs each, returns matches
  with index; card candidates filtered by `luhnValid`.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit `feat(core): deterministic regex fast-path with Luhn gate`. (skipped: no-git decision, Phase 4)

## Task 5: Token estimator + batching
Files: create `packages/core/src/jev/tokens.ts`, `packages/core/test/tokens.test.ts`
Consumes: `Span` from `types.ts`.
Produces: `estimateTokens(text: string): number`; `batchSpans(spans: Span[], maxTokensPerCall: number, perSpanOverhead?: number): Span[][]`.

- [x] Step 1: write `test/tokens.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { estimateTokens, batchSpans } from "../src/jev/tokens.js";
  const mk = (n:number, len:number) => Array.from({length:n}, (_,i)=>({ id:`s${i}`, text:"x".repeat(len), path:"" }));
  test("estimates ~ chars/4", () => { expect(estimateTokens("x".repeat(40))).toBe(10); });
  test("splits spans across batches by budget", () => {
    const batches = batchSpans(mk(4, 40), 25, 0); // each ~10 tok, 2 per batch
    expect(batches).toHaveLength(2);
    expect(batches.flat()).toHaveLength(4);
  });
  test("an oversized single span gets its own batch, never dropped", () => {
    const batches = batchSpans([{ id:"big", text:"x".repeat(400), path:"" }], 25, 0);
    expect(batches).toEqual([[{ id:"big", text:"x".repeat(400), path:"" }]]);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `estimateTokens = ceil(len/4)`; `batchSpans` greedily fills batches up to
  `maxTokensPerCall`, flushing when the next span would overflow, and emits an over-budget span as
  its own batch.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit `feat(core): token estimator and batching guard`. (skipped: no-git decision, Phase 4)

## Task 6: Jev adapter + mock runtime + fixtures
Files: create `packages/core/src/jev/fixtures.ts`, `packages/core/src/jev/mock.ts`,
`packages/core/src/jev/adapter.ts`, `packages/core/test/jev-mock.test.ts`
Consumes: `Span`, `DetectorResult`, `JevConfig`, `Mode` from `types.ts`; `batchSpans` from `tokens.ts`.
Produces: `evaluateSpans(params: { spans: Span[]; state: string; config: JevConfig; mode: Mode; client?: JevClient }): Promise<{ results: Map<string, DetectorResult>; calls: number }>`.
`JevClient` is the minimal interface the live SDK satisfies, injectable for fail-closed tests.

- [x] Step 1: write `test/jev-mock.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { evaluateSpans } from "../src/jev/adapter.js";
  import { DEFAULT_JEV_CONFIG } from "../src/jev/adapter.js";
  const run = (text:string) => evaluateSpans({
    spans:[{ id:"s0", text, path:"" }], state:text, config:DEFAULT_JEV_CONFIG, mode:"mock" });
  test("mock flags an explicit person name as direct_pii", async () => {
    const { results } = await run("My name is Alice Johnson and I live at 42 Main St.");
    expect(results.get("s0")!.direct_pii).toBeGreaterThan(0.8);
  });
  test("mock flags contextual quasi-identifier", async () => {
    const { results } = await run("the VP of Sales who moved to Austin last Tuesday");
    expect(results.get("s0")!.contextual_quasi_identifier).toBeGreaterThan(0.6);
  });
  test("mock flags health data", async () => {
    const { results } = await run("the patient was diagnosed with diabetes");
    expect(results.get("s0")!.regulated_health_or_financial).toBeGreaterThan(0.8);
  });
  test("mock leaves benign ops text all-low", async () => {
    const { results } = await run("the service restarted at 02:00 UTC");
    const d = results.get("s0")!;
    expect(Math.max(d.direct_pii, d.credentials_or_secrets, d.regulated_health_or_financial)).toBeLessThan(0.15);
  });
  test("counts one call per batch", async () => {
    const { calls } = await evaluateSpans({
      spans: Array.from({length:3},(_,i)=>({id:`s${i}`,text:"hi",path:""})),
      state:"hi", config:{ ...DEFAULT_JEV_CONFIG, maxTokensPerCall:1 }, mode:"mock" });
    expect(calls).toBe(3);
  });
  test("live mode fails closed when the client throws", async () => {
    const throwing = { systemOne: async () => { throw new Error("502"); } };
    const { results } = await evaluateSpans({
      spans:[{ id:"s0", text:"x", path:"" }], state:"x",
      config:DEFAULT_JEV_CONFIG, mode:"live", client: throwing as any });
    // fail-closed: never returns all-zero/ALLOW — contextual set high so policy reroutes
    expect(results.get("s0")!.contextual_quasi_identifier).toBeGreaterThanOrEqual(0.15);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. `fixtures.ts`: array of `{ match: RegExp; detectors: Partial<DetectorResult> }`
  covering name/address → direct_pii; "VP/manager/moved to/last <day>" → contextual; password/token/
  api key phrases → credentials; "diagnosed/patient/prescribed/mrn" → health; merge by max, default
  0.02. `mock.ts`: `evaluateMock(span)` → `DetectorResult`. `adapter.ts`: `evaluateSpans` batches via
  `batchSpans`; mock mode → per-span `evaluateMock`; live mode → one `client.systemOne({ state, questions })`
  per batch with `noul()`/`score()` questions, mapping answers back by span id; on throw, fail-closed
  (`contextual_quasi_identifier: 0.5`, others untouched-low). `DEFAULT_JEV_CONFIG` exports the pinned defaults.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit `feat(core): Jev adapter with offline mock runtime and fail-closed live path`. (skipped: no-git decision, Phase 4)

## Task 7: Policy engine + default preset
Files: create `packages/core/src/policy/presets.ts`, `packages/core/src/policy/engine.ts`,
`packages/core/test/policy.test.ts`
Consumes: `DetectorResult`, `Policy`, `PolicyRule`, `Action`, `ACTION_PRIORITY` from `types.ts`.
Produces: `DEFAULT_POLICY: Policy`; `evaluate(detectors: DetectorResult, policy: Policy): { action: Action; rule?: PolicyRule }`.

- [x] Step 1: write `test/policy.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { evaluate } from "../src/policy/engine.js";
  import { DEFAULT_POLICY } from "../src/policy/presets.js";
  const base = { direct_pii:0, contextual_quasi_identifier:0, credentials_or_secrets:0, regulated_health_or_financial:0, sensitivity_severity:0 };
  test("all-low → ALLOW", () => {
    expect(evaluate(base, DEFAULT_POLICY).action).toBe("ALLOW");
  });
  test("high direct PII → REDACT_AND_FORWARD", () => {
    expect(evaluate({ ...base, direct_pii:0.93 }, DEFAULT_POLICY).action).toBe("REDACT_AND_FORWARD");
  });
  test("mid contextual → REROUTE_LOCAL", () => {
    expect(evaluate({ ...base, contextual_quasi_identifier:0.4 }, DEFAULT_POLICY).action).toBe("REROUTE_LOCAL");
  });
  test("overlapping bands: credentials 0.95 → BLOCK wins over its own REDACT rule", () => {
    expect(evaluate({ ...base, credentials_or_secrets:0.95 }, DEFAULT_POLICY).action).toBe("BLOCK");
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `DEFAULT_POLICY` (the rule set in `plan.md`), and `evaluate`: test every rule's
  `op(detectors[detector], threshold)`, collect matches, return the one with max `ACTION_PRIORITY`
  (first-in-order on ties); ALLOW with no `rule` when none match.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit `feat(core): priority-ordered policy engine and balanced preset`. (skipped: no-git decision, Phase 4)

## Task 8: Reversible vault
Files: create `packages/core/src/vault/index.ts`, `packages/core/test/vault.test.ts`
Consumes: nothing beyond stdlib.
Produces: `class Vault { store(value: string, type: string): string; get(ph: string): string | undefined; entries(): [string,string][] }`;
`rehydrate(text: string, vault: Vault): string`.

- [x] Step 1: write `test/vault.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { Vault, rehydrate } from "../src/vault/index.js";
  test("typed, incrementing placeholders", () => {
    const v = new Vault();
    expect(v.store("Alice","PII_NAME")).toBe("[REDACTED_PII_NAME_1]");
    expect(v.store("Bob","PII_NAME")).toBe("[REDACTED_PII_NAME_2]");
    expect(v.store("sk-xyz","SECRET")).toBe("[REDACTED_SECRET_1]");
  });
  test("rehydrate restores originals", () => {
    const v = new Vault();
    const p = v.store("Alice","PII_NAME");
    expect(rehydrate(`Hi ${p}, welcome`, v)).toBe("Hi Alice, welcome");
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `Vault` with per-type counters, placeholder format `[REDACTED_<TYPE>_<n>]`,
  reverse map; `rehydrate` replaces every stored placeholder with its original (global replace).
- [x] Step 4: run → PASSES.
- [~] Step 5: commit `feat(core): reversible in-memory token vault`. (skipped: no-git decision, Phase 4)

## Task 9: redact() orchestrator + public surface
Files: create `packages/core/src/redact.ts`, rewrite `packages/core/src/index.ts`,
`packages/core/test/redact.test.ts`
Consumes: everything above.
Produces: `redact(payload: Payload, options?: RedactOptions): Promise<RedactResult>`; `index.ts`
re-exports `redact`, `rehydrate`, `Vault`, `DEFAULT_POLICY`, `chunk`, `scanText`, and all types.

- [x] Step 1: write `test/redact.test.ts`:
  ```ts
  import { expect, test, beforeEach } from "vitest";
  import { redact, rehydrate } from "../src/index.js";
  beforeEach(() => { delete process.env.TYPESAFE_API_KEY; }); // proves no key needed
  test("regex span is redacted with zero jev cost", async () => {
    const r = await redact("deploy key AKIAIOSFODNN7EXAMPLE now");
    expect(r.output).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(r.output).toMatch(/\[REDACTED_[A-Z_]+_1\]/);
    expect(r.stats.regexRedactions).toBe(1);
  });
  test("direct-PII sentence redacts and round-trips", async () => {
    const r = await redact("My name is Alice Johnson.");
    expect(r.output).toContain("[REDACTED_PII");
    expect(rehydrate(r.output as string, r.vault)).toBe("My name is Alice Johnson.");
  });
  test("credentials sentence sets blocked", async () => {
    const r = await redact("The admin password is hunter2 and the API key is live there.");
    expect(r.blocked).toBe(true);
    expect(r.decisions.some(d=>d.action==="BLOCK")).toBe(true);
  });
  test("benign payload passes through untouched, not blocked", async () => {
    const r = await redact("The service restarted at 02:00 UTC.");
    expect(r.output).toBe("The service restarted at 02:00 UTC.");
    expect(r.blocked).toBe(false);
    expect(r.stats.actions.ALLOW).toBeGreaterThan(0);
  });
  test("json payload redacts a field and keeps shape", async () => {
    const r = await redact({ note:"My name is Alice Johnson.", id:"ORD-1" }) as any;
    expect((r.output as any).id).toBe("ORD-1");
    expect((r.output as any).note).toContain("[REDACTED_PII");
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `redact`: `chunk` → regex pass (substring-redact into `workingText`, push
  regex decisions + vault) → `evaluateSpans` on residual non-empty spans (state = original payload
  string) → `evaluate` policy per span → apply action (REDACT: whole-span placeholder via vault;
  BLOCK: set `blocked`; REROUTE/ALLOW: leave) → `rebuild(workingText)` → assemble `stats`/`decisions`.
  Default `mode:"mock"`, `policy:DEFAULT_POLICY`. Rewrite `index.ts` re-exports.
- [x] Step 4: run → PASSES; then full `pnpm -C packages/core test`.
- [~] Step 5: commit `feat(core): redact orchestrator and public API`. (skipped: no-git decision, Phase 4)
