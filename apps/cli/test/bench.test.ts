import { expect, test } from "vitest";
import { parseDataset, runBench } from "../src/bench.js";
import { DEFAULT_POLICY } from "veilgate";

test("parseDataset reads JSONL and skips blank lines", () => {
  const rows = parseDataset('{"text":"a","label":"safe"}\n\n{"text":"b","label":"sensitive"}\n');
  expect(rows).toHaveLength(2);
  expect(rows[1]).toEqual({ text: "b", label: "sensitive" });
});

test("parseDataset rejects a bad label", () => {
  expect(() => parseDataset('{"text":"a","label":"maybe"}')).toThrow(/label/i);
});

test("parseDataset rejects a non-string text", () => {
  expect(() => parseDataset('{"text":123,"label":"safe"}')).toThrow(/text/i);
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
  expect(report.policy).toBe("balanced");
});
