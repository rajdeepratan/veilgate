#!/usr/bin/env node
/**
 * Veilgate — one-file demo of everything that's built, in mock mode (no API key).
 *
 *   Run:  pnpm -r build && node examples/demo.mjs
 *
 * This file imports from each package's built `dist/` so it runs straight from the repo.
 * In a real app you'd import by package name instead, e.g.:
 *
 *   import { redact, rehydrate } from "veilgate";
 *   import { PRESETS, loadPolicy } from "veilgate-policy";
 *   import { runGateway, createHttpHandler } from "veilgate-proxy";
 *
 * Everything below is `mode: "mock"` — deterministic, no network, no key. Live mode
 * (a real Jev API call) is a known gap and intentionally not exercised here.
 */
import { redact, rehydrate } from "../packages/core/dist/index.js";
import { PRESETS, loadPolicy } from "../packages/policy/dist/index.js";
import { runGateway, createHttpHandler } from "../packages/middleware-proxy/dist/index.js";
import { createServer } from "node:http";

const hr = (title) => console.log(`\n${"─".repeat(68)}\n${title}\n${"─".repeat(68)}`);

// ── 1. Core: detect + redact, then round-trip ───────────────────────────────
hr("1. core — redact() + rehydrate()");
{
  const input = "My name is Alice Johnson.";
  const r = await redact(input);
  console.log("input    :", input);
  console.log("output   :", r.output, "   (what you'd send to a cloud model)");
  console.log("blocked  :", r.blocked);
  console.log("rehydrate:", rehydrate(r.output, r.vault), "   (restored for the end user)");
  console.log("round-trips cleanly:", rehydrate(r.output, r.vault) === input);
}

// ── 2. Regex fast-path strips secrets locally, zero Jev cost ────────────────
hr("2. core — deterministic regex fast-path (local, zero-latency)");
{
  const r = await redact("deploy with key AKIAIOSFODNN7EXAMPLE and card 4242 4242 4242 4242");
  console.log("output        :", r.output);
  console.log("regexRedactions:", r.stats.regexRedactions, "(AWS key + Luhn-valid card, stripped before any network call)");
}

// ── 3. Policy presets change the outcome for the same input ─────────────────
hr("3. policy — same input, different presets");
{
  const text = "the patient was diagnosed with diabetes";
  for (const name of ["balanced", "hipaa-safe-harbor"]) {
    const r = await redact(text, { policy: PRESETS[name] });
    const action = r.blocked ? "BLOCK" : Object.entries(r.stats.actions).find(([, n]) => n > 0)?.[0] ?? "ALLOW";
    console.log(`${name.padEnd(18)} -> ${action}`);
  }
}

// ── 4. Declarative policy from YAML (with preset inheritance) ───────────────
hr("4. policy — load a custom policy from YAML");
{
  const policy = loadPolicy(`
name: strict-secrets
extends: soc2-secrets
rules:
  - { detector: direct_pii, op: gt, threshold: 0.5, action: REDACT_AND_FORWARD, placeholderType: PII }
`);
  console.log("loaded policy:", policy.name, "with", policy.rules.length, "rules (inherited + custom)");
}

// ── 5. Gateway: the model only ever sees redacted text ─────────────────────
hr("5. proxy — runGateway() redacts outbound, re-hydrates the reply");
{
  let sawByModel;
  const result = await runGateway("My name is Alice Johnson.", {
    forward: async (redacted) => {
      sawByModel = redacted; // this is what actually leaves your boundary
      return { text: `Sure, I'll help ${redacted}` };
    },
  });
  console.log("the model received :", sawByModel);
  console.log("the caller gets    :", result.text, "  (re-hydrated)");
  console.log("status             :", result.status);
}

// ── 6. Gateway blocks credentials before they leave ────────────────────────
hr("6. proxy — a BLOCK decision refuses to forward");
{
  try {
    await runGateway("the admin password is hunter2", { forward: async () => ({ text: "never runs" }) });
    console.log("unexpected: not blocked");
  } catch (err) {
    console.log("blocked as expected:", err.constructor.name, `(${err.reason})`);
  }
}

// ── 7. HTTP firewall: a real server you can curl ───────────────────────────
hr("7. proxy — createHttpHandler() over a real HTTP server");
{
  const server = createServer(createHttpHandler({ forward: async (p) => ({ text: `ok: ${p}` }) }));
  await new Promise((res) => server.listen(0, res));
  const base = `http://127.0.0.1:${server.address().port}`;
  console.log(`ephemeral server on ${base} (closes when the demo ends — for one you can curl, run: pnpm serve)`);
  for (const body of ["The service restarted at 02:00 UTC.", "the admin password is hunter2"]) {
    const resp = await fetch(base, { method: "POST", body: JSON.stringify(body) });
    const json = await resp.json();
    console.log(`  POST ${JSON.stringify(body).padEnd(40)} -> ${resp.status} ${resp.status === 403 ? `BLOCKED (${json.reason})` : json.status}`);
  }
  server.close();
}

hr("done");
console.log("Also try the CLI:  node apps/cli/dist/bin.js bench apps/cli/fixtures/sample.jsonl");
console.log("Framework middlewares (ai-sdk, langchain) are covered by their package test suites.");
