import { describe, expect, it } from "vitest";
import { redact, rehydrate } from "../src/index.js";

/**
 * Live integration test — exercises the real `@typesafe-ai/sdk` path end to end.
 *
 * Skipped unless `TYPESAFE_API_KEY` is set, so CI and ordinary `pnpm test` runs stay hermetic and
 * need no key. To run it (needs a funded TypeSafe key):
 *
 *   TYPESAFE_API_KEY=... pnpm --filter veilgate test live-integration
 *
 * Passing this is what lets the "live adapter is unverified" caveat be removed.
 */
const hasKey = Boolean(process.env.TYPESAFE_API_KEY);

describe.skipIf(!hasKey)("live Jev integration", () => {
  it(
    "evaluates a real payload in live mode, redacts, and round-trips exactly",
    async () => {
      const input =
        "Our customer is Alice Johnson; rotate the internal service token svc_live_7f3a9b2c4d8e.";

      const r = await redact(input, { mode: "live" });

      // 1. The call reached the real Jev API (at least one systemOne round trip).
      expect(r.stats.jevCalls).toBeGreaterThan(0);

      // 2. The pipeline produced per-span decisions.
      expect(r.decisions.length).toBeGreaterThan(0);

      // 3. The sensitive payload is not passed through untouched: it is blocked, or something is
      //    redacted/rerouted. (We don't assert exact spans — the live model's calls vary.)
      const output = typeof r.output === "string" ? r.output : JSON.stringify(r.output);
      const changed = r.blocked || output.includes("[REDACTED_") || output !== input;
      expect(changed).toBe(true);

      // 4. Re-hydration is exact when something was redacted (reversible vault round trip).
      if (!r.blocked) {
        expect(rehydrate(output, r.vault)).toBe(input);
      }
    },
    30_000,
  );
});
