# jev-redact CLI + benchmark suite — Tasks

Execution: task-by-task TDD (red → green). No git (carried); commit steps N/A. One Phase 6 verify +
Phase 7 review at the end.

---

## Task 1: Scaffold apps/cli + workspace glob
Files: modify `pnpm-workspace.yaml` (add `apps/*`); create
`apps/cli/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`, `src/index.ts`
(temp `export const VERSION = "0.1.0";`), `test/smoke.test.ts`.
Produces: a buildable/testable `@typesafe-ai/jev-redact-cli` with bin `jev-redact`.

- [x] Step 1: write `test/smoke.test.ts` asserting `VERSION === "0.1.0"`.
- [x] Step 2: `pnpm -C apps/cli test` → FAILS.
- [x] Step 3: add `apps/*` to `pnpm-workspace.yaml`. Write configs. `package.json` name
  `@typesafe-ai/jev-redact-cli`, `"bin": { "jev-redact": "dist/bin.js" }`, deps
  `{"@typesafe-ai/jev-redact":"workspace:*","@typesafe-ai/jev-redact-policy":"workspace:*"}`, devDeps
  `@types/node`, `tsup`, `typescript`, `vitest`. `tsup.config.ts` entries `["src/index.ts","src/bin.ts"]`,
  `banner: { js: "#!/usr/bin/env node" }`.
- [x] Step 4: `pnpm install`; `pnpm -C apps/cli test` → PASSES; build emits `dist/`.
- [~] Step 5: commit — N/A (no git).

## Task 2: Metrics
Files: create `apps/cli/src/metrics.ts`, `test/metrics.test.ts`.
Produces: `computeMetrics(pairs: { gold: boolean; pred: boolean }[]): Metrics` where
`Metrics = { tp; fp; fn; tn; precision; recall; f1 }`; `percentile(values: number[], p: number): number`.

- [x] Step 1: write `test/metrics.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { computeMetrics, percentile } from "../src/metrics.js";
  test("computes a confusion matrix and P/R/F1", () => {
    const m = computeMetrics([
      { gold: true, pred: true },   // TP
      { gold: true, pred: true },   // TP
      { gold: true, pred: false },  // FN
      { gold: false, pred: true },  // FP
      { gold: false, pred: false }, // TN
    ]);
    expect([m.tp, m.fp, m.fn, m.tn]).toEqual([2, 1, 1, 1]);
    expect(m.precision).toBeCloseTo(2 / 3);
    expect(m.recall).toBeCloseTo(2 / 3);
    expect(m.f1).toBeCloseTo(2 / 3);
  });
  test("defaults P/R/F1 to 0 when denominators are 0", () => {
    const m = computeMetrics([{ gold: false, pred: false }]);
    expect(m.precision).toBe(0);
    expect(m.recall).toBe(0);
    expect(m.f1).toBe(0);
  });
  test("percentile uses nearest-rank and clamps", () => {
    expect(percentile([1, 2, 3, 4], 50)).toBe(2);
    expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), 95)).toBe(95);
    expect(percentile([], 50)).toBe(0);
    expect(percentile([5], 100)).toBe(5);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. `computeMetrics` counts tp/fp/fn/tn; `precision=tp/(tp+fp)||0` guarded;
  `recall=tp/(tp+fn)||0`; `f1=2PR/(P+R)||0`. `percentile`: sort asc, `idx=clamp(ceil(p/100*n)-1, 0, n-1)`,
  `n===0 → 0`.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 3: Dataset parsing + runBench
Files: create `apps/cli/src/bench.ts`, `test/bench.test.ts`.
Consumes: `redact`, `estimateTokens`, `DEFAULT_JEV_CONFIG`, `Policy`, `Mode`, `JevConfig` from
`@typesafe-ai/jev-redact`; `computeMetrics`, `percentile` from `metrics.js`.
Produces: `parseDataset(jsonl: string): BenchRecord[]` (`{ text; label: "sensitive"|"safe" }`);
`runBench(records, opts: { policy: Policy; policyName: string; mode?: Mode; jev?: Partial<JevConfig> }):
Promise<BenchReport>` (`{ count; metrics; latencyP50Ms; latencyP95Ms; estCostPer10kUsd; policy }`).

- [x] Step 1: write `test/bench.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { parseDataset, runBench } from "../src/bench.js";
  import { DEFAULT_POLICY } from "@typesafe-ai/jev-redact";

  test("parseDataset reads JSONL and skips blank lines", () => {
    const rows = parseDataset('{"text":"a","label":"safe"}\n\n{"text":"b","label":"sensitive"}\n');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual({ text: "b", label: "sensitive" });
  });
  test("parseDataset rejects a bad label", () => {
    expect(() => parseDataset('{"text":"a","label":"maybe"}')).toThrow(/label/i);
  });
  test("runBench scores a labeled set and reports latency + cost", async () => {
    const records = parseDataset(
      [
        '{"text":"the admin password is hunter2","label":"sensitive"}',
        '{"text":"My name is Alice Johnson.","label":"sensitive"}',
        '{"text":"ssn 123-45-6789 on file","label":"sensitive"}',
        '{"text":"the service restarted at 02:00 UTC","label":"safe"}',
      ].join("\n"),
    );
    const report = await runBench(records, { policy: DEFAULT_POLICY, policyName: "balanced" });
    expect(report.count).toBe(4);
    expect(report.metrics.tp).toBe(3);
    expect(report.metrics.fp).toBe(0);
    expect(report.metrics.precision).toBe(1);
    expect(report.metrics.recall).toBe(1);
    expect(report.latencyP50Ms).toBeGreaterThanOrEqual(0);
    expect(report.estCostPer10kUsd).toBeGreaterThan(0);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. `parseDataset`: split on `\n`, skip empties, `JSON.parse` each, validate
  `text` string + `label ∈ {sensitive,safe}` (throw otherwise). `runBench`: per record time `redact`
  with `performance.now()`, classify `pred = blocked || decisions has REDACT_AND_FORWARD/REROUTE_LOCAL
  || stats.regexRedactions>0`, `gold = label==="sensitive"`; accumulate `estimateTokens(text)`;
  `metrics=computeMetrics(pairs)`; p50/p95 via `percentile`; `estCostPer10kUsd =
  (sumTokens/count)*10000*(price/1e6)` with `price` from `{...DEFAULT_JEV_CONFIG, ...opts.jev}`.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 4: runCli + reports + bin + public surface
Files: create `apps/cli/src/report.ts`, `src/cli.ts`, `src/bin.ts`, `fixtures/sample.jsonl`; rewrite
`src/index.ts`; create `test/cli.test.ts`.
Consumes: everything above; `redact` from core; `getPreset` from `@typesafe-ai/jev-redact-policy`.
Produces: `runCli(argv: string[], io: CliIo): Promise<number>` where
`CliIo = { stdout; stderr; readStdin; readFile }`; `formatRedactReport`, `formatBenchReport`;
`src/index.ts` re-exports `runCli`, `computeMetrics`, `percentile`, `runBench`, `parseDataset`,
the formatters, types, and `VERSION`.

- [x] Step 1: write `test/cli.test.ts`:
  ```ts
  import { expect, test } from "vitest";
  import { runCli, type CliIo } from "../src/cli.js";

  function fakeIo(over: Partial<CliIo> = {}) {
    const out: string[] = [];
    const err: string[] = [];
    const io: CliIo = {
      stdout: (s) => out.push(s),
      stderr: (s) => err.push(s),
      readStdin: async () => "",
      readFile: async () => "",
      ...over,
    };
    return { io, out, err };
  }

  test("redact --json prints a redacted report and exits 0", async () => {
    const { io, out } = fakeIo();
    const code = await runCli(["redact", "My name is Alice Johnson.", "--json"], io);
    expect(code).toBe(0);
    const report = JSON.parse(out.join("\n"));
    expect(report.output).toContain("[REDACTED_PII");
    expect(report.stats).toBeTruthy();
  });

  test("redact reads stdin and reports a blocked payload", async () => {
    const { io, out } = fakeIo({ readStdin: async () => "the admin password is hunter2" });
    const code = await runCli(["redact", "--json"], io);
    expect(code).toBe(0);
    expect(JSON.parse(out.join("\n")).blocked).toBe(true);
  });

  test("bench --json reports metrics, latency and cost", async () => {
    const dataset = [
      '{"text":"the admin password is hunter2","label":"sensitive"}',
      '{"text":"the service restarted at 02:00 UTC","label":"safe"}',
    ].join("\n");
    const { io, out } = fakeIo({ readFile: async () => dataset });
    const code = await runCli(["bench", "data.jsonl", "--json"], io);
    expect(code).toBe(0);
    const report = JSON.parse(out.join("\n"));
    expect(report.metrics).toBeTruthy();
    expect(report.latencyP50Ms).toBeGreaterThanOrEqual(0);
    expect(typeof report.estCostPer10kUsd).toBe("number");
  });

  test("unknown command exits non-zero with usage on stderr", async () => {
    const { io, err } = fakeIo();
    const code = await runCli(["frobnicate"], io);
    expect(code).not.toBe(0);
    expect(err.join("\n")).toMatch(/usage/i);
  });

  test("an unknown policy exits non-zero", async () => {
    const { io, err } = fakeIo();
    const code = await runCli(["redact", "hi", "--policy", "nope"], io);
    expect(code).not.toBe(0);
    expect(err.join("\n")).toMatch(/preset/i);
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement. `cli.ts`: `parseArgs({ args, options:{ policy:{type:"string",default:"balanced"},
  mode:{type:"string",default:"mock"}, json:{type:"boolean",default:false} }, allowPositionals:true })`.
  `redact`: text = positional[1] ?? `await io.readStdin()`; `policy=getPreset(values.policy)`;
  `r=await redact(text,{policy,mode})`; build `{ output:r.output, blocked:r.blocked, decisions:r.decisions,
  stats:r.stats }`; print JSON or `formatRedactReport`. `bench`: `file=positional[1]` (error if missing);
  `records=parseDataset(await io.readFile(file))`; `report=await runBench(...)`; print JSON or
  `formatBenchReport`. Unknown command or thrown error → `io.stderr(usage/message)`, return 1.
  `report.ts`: compact human strings. `bin.ts`: shebang; real `io` (stdin drain, `fs.readFile`,
  `process.stdout.write`); `runCli(process.argv.slice(2), io).then(c => { process.exitCode = c; })`.
  `fixtures/sample.jsonl`: ~6 labeled lines. Rewrite `index.ts` re-exports.
- [x] Step 4: run → PASSES; then full `pnpm -C apps/cli test` and `pnpm -r build`.
- [~] Step 5: commit — N/A.
