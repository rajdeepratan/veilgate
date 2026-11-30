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

test("redact (human) prints a readable report", async () => {
  const { io, out } = fakeIo();
  const code = await runCli(["redact", "My name is Alice Johnson."], io);
  expect(code).toBe(0);
  expect(out.join("\n")).toMatch(/REDACTED_PII/);
});

test("unknown command exits non-zero with usage on stderr", async () => {
  const { io, err } = fakeIo();
  const code = await runCli(["frobnicate"], io);
  expect(code).not.toBe(0);
  expect(err.join("\n")).toMatch(/usage/i);
});

test("an unknown policy exits non-zero naming the preset problem", async () => {
  const { io, err } = fakeIo();
  const code = await runCli(["redact", "hi", "--policy", "nope"], io);
  expect(code).not.toBe(0);
  expect(err.join("\n")).toMatch(/preset/i);
});

test("bench with no file exits non-zero", async () => {
  const { io, err } = fakeIo();
  const code = await runCli(["bench"], io);
  expect(code).not.toBe(0);
  expect(err.join("\n")).toMatch(/dataset|file|usage/i);
});
