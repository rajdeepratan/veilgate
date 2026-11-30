import { expect, test } from "vitest";
import { estimateTokens, batchSpans } from "../src/jev/tokens.js";
import type { Span } from "../src/types.js";

const mk = (n: number, len: number): Span[] =>
  Array.from({ length: n }, (_, i) => ({ id: `s${i}`, text: "x".repeat(len), path: "" }));

test("estimates ~ chars/4", () => {
  expect(estimateTokens("x".repeat(40))).toBe(10);
});

test("splits spans across batches by budget", () => {
  const batches = batchSpans(mk(4, 40), 25, 0); // each ~10 tok -> 2 per batch
  expect(batches).toHaveLength(2);
  expect(batches.flat()).toHaveLength(4);
});

test("an oversized single span gets its own batch, never dropped", () => {
  const big: Span = { id: "big", text: "x".repeat(400), path: "" };
  const batches = batchSpans([big], 25, 0);
  expect(batches).toEqual([[big]]);
});

test("per-span overhead counts toward the budget", () => {
  const batches = batchSpans(mk(3, 4), 10, 5); // each 1 tok + 5 overhead = 6 -> 1 per batch
  expect(batches).toHaveLength(3);
});
