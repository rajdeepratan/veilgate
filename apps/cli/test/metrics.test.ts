import { expect, test } from "vitest";
import { computeMetrics, percentile } from "../src/metrics.js";

test("computes a confusion matrix and P/R/F1", () => {
  const m = computeMetrics([
    { gold: true, pred: true }, // TP
    { gold: true, pred: true }, // TP
    { gold: true, pred: false }, // FN
    { gold: false, pred: true }, // FP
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
