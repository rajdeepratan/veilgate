import { expect, test } from "vitest";
import { evaluateSpans, DEFAULT_JEV_CONFIG } from "../src/jev/adapter.js";
import type { Span } from "../src/types.js";

const run = (text: string) =>
  evaluateSpans({
    spans: [{ id: "s0", text, path: "" }],
    state: text,
    config: DEFAULT_JEV_CONFIG,
    mode: "mock",
  });

test("mock flags an explicit person name as direct_pii", async () => {
  const { results } = await run("My name is Alice Johnson and I live at 42 Main St.");
  expect(results.get("s0")!.direct_pii).toBeGreaterThan(0.8);
});

test("mock flags a contextual quasi-identifier", async () => {
  const { results } = await run("the VP of Sales who moved to Austin last Tuesday");
  expect(results.get("s0")!.contextual_quasi_identifier).toBeGreaterThan(0.6);
});

test("mock flags credentials", async () => {
  const { results } = await run("the admin password is hunter2");
  expect(results.get("s0")!.credentials_or_secrets).toBeGreaterThan(0.8);
});

test("mock flags regulated health data", async () => {
  const { results } = await run("the patient was diagnosed with diabetes");
  expect(results.get("s0")!.regulated_health_or_financial).toBeGreaterThan(0.8);
});

test("mock leaves benign ops text all-low", async () => {
  const { results } = await run("the service restarted at 02:00 UTC");
  const d = results.get("s0")!;
  expect(
    Math.max(d.direct_pii, d.credentials_or_secrets, d.regulated_health_or_financial),
  ).toBeLessThan(0.15);
});

test("counts one call per batch", async () => {
  const spans: Span[] = Array.from({ length: 3 }, (_, i) => ({
    id: `s${i}`,
    text: "hi",
    path: "",
  }));
  const { calls } = await evaluateSpans({
    spans,
    state: "hi",
    config: { ...DEFAULT_JEV_CONFIG, maxTokensPerCall: 1 },
    mode: "mock",
  });
  expect(calls).toBe(3);
});

test("no spans means no calls", async () => {
  const { calls, results } = await evaluateSpans({
    spans: [],
    state: "",
    config: DEFAULT_JEV_CONFIG,
    mode: "mock",
  });
  expect(calls).toBe(0);
  expect(results.size).toBe(0);
});

test("live mode fails closed when the client throws", async () => {
  const throwing = {
    systemOne: async () => {
      throw new Error("502 upstream");
    },
  };
  const { results } = await evaluateSpans({
    spans: [{ id: "s0", text: "x", path: "" }],
    state: "x",
    config: DEFAULT_JEV_CONFIG,
    mode: "live",
    client: throwing,
  });
  // Fail-closed: must never downgrade to an ALLOW-shaped all-zero result.
  expect(results.get("s0")!.contextual_quasi_identifier).toBeGreaterThanOrEqual(0.15);
});

test("live mode maps injected client answers back per span", async () => {
  const client = {
    systemOne: async () => ({
      answers: { "s0::direct_pii": 0.91, "s0::sensitivity_severity": 0.7 },
    }),
  };
  const { results } = await evaluateSpans({
    spans: [{ id: "s0", text: "x", path: "" }],
    state: "x",
    config: DEFAULT_JEV_CONFIG,
    mode: "live",
    client,
  });
  expect(results.get("s0")!.direct_pii).toBeCloseTo(0.91);
});
