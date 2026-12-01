import { describe, expect, it } from "vitest";
import { redact, rehydrate } from "../src/index.js";

/**
 * Live integration test — exercises the real `@typesafe-ai/sdk` path end to end.
 *
 * Skipped unless `TYPESAFE_API_KEY` is set, so CI and ordinary `pnpm test` runs stay hermetic and
 * need no key. To run it (needs a funded TypeSafe key):
 *
 *   TYPESAFE_API_KEY=... pnpm --filter veilgate test:integration
 *
 * Passing this is what lets the "live adapter is unverified" caveat be removed. It asserts the
 * mapping actually works — the right detector fires and drives the right policy action — not just
 * that the call didn't throw.
 */
const hasKey = Boolean(process.env.TYPESAFE_API_KEY);
const TIMEOUT = 30_000;

const asString = (p: unknown): string => (typeof p === "string" ? p : JSON.stringify(p));

describe.skipIf(!hasKey)("live Jev integration", () => {
  it(
    "flags a secret → block or redact",
    async () => {
      const input = "Please rotate the production admin password: hunter2-prod-db-9f3a.";
      const r = await redact(input, { mode: "live" });

      expect(r.stats.jevCalls).toBeGreaterThan(0);
      // A clear credential trips credentials_or_secrets → BLOCK (>0.9) or REDACT (>0.5).
      expect(r.blocked || asString(r.output).includes("[REDACTED")).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "flags PII → a non-allow action, and re-hydrates exactly",
    async () => {
      const input = "The account holder is Alice Johnson, living at 42 Maple Street, Austin.";
      const r = await redact(input, { mode: "live" });

      expect(r.stats.jevCalls).toBeGreaterThan(0);
      // direct_pii / quasi-identifier should push this off a plain ALLOW (redact or reroute).
      expect(r.decisions.some((d) => d.action !== "ALLOW")).toBe(true);
      // Whatever was redacted round-trips exactly (unless the whole thing was blocked).
      if (!r.blocked) {
        expect(rehydrate(asString(r.output), r.vault)).toBe(input);
      }
    },
    TIMEOUT,
  );

  it(
    "passes benign text through untouched",
    async () => {
      const input = "The weather is pleasant this afternoon and the meeting went well.";
      const r = await redact(input, { mode: "live" });

      expect(r.blocked).toBe(false);
      expect(asString(r.output)).toBe(input); // nothing redacted
    },
    TIMEOUT,
  );
});
