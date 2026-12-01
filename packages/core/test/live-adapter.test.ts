import { describe, expect, it, vi } from "vitest";
import { redact } from "../src/index.js";

/**
 * Hermetic unit test of the built-in live client (`createLiveClient`): `@typesafe-ai/sdk` is mocked,
 * so this runs in CI with no key and no network. It guards the two things the type-checker can't:
 * that questions are sent as the SDK's `{ name: question }` **map** (not an array), and that nested
 * `answers[name].noul` / `.score` responses are projected back to detector probabilities.
 */
const capture = vi.hoisted(() => ({ req: undefined as unknown }));

vi.mock("@typesafe-ai/sdk", () => ({
  noul: (instructions: string) => ({ type: "noul", instructions }),
  score: (instructions: string, criteria: readonly unknown[]) => ({ type: "score", instructions, criteria }),
  TypeSafeClient: class {
    constructor(_config: { apiKey?: string; baseURL?: string }) {}
    async systemOne(req: { questions: Record<string, { type: string }> }) {
      capture.req = req;
      const answers: Record<string, unknown> = {};
      for (const key of Object.keys(req.questions)) {
        if (key.endsWith("::direct_pii")) answers[key] = { type: "noul", noul: 0.97 };
        else if (key.endsWith("::sensitivity_severity")) answers[key] = { type: "score", score: 0.4 };
        else answers[key] = { type: "noul", noul: 0.01 };
      }
      return { answers };
    }
  },
}));

describe("live adapter (mocked @typesafe-ai/sdk)", () => {
  it("sends a questions map and maps nested answers back to decisions", async () => {
    const r = await redact("The account holder is Alice Johnson.", { mode: "live" });

    const req = capture.req as { questions: Record<string, { type: string }> };
    // Questions go as a MAP keyed by `<spanId>::<detector>`, not an array.
    expect(Array.isArray(req.questions)).toBe(false);
    const keys = Object.keys(req.questions);
    expect(keys.some((k) => k.endsWith("::direct_pii"))).toBe(true);
    expect(req.questions[keys.find((k) => k.endsWith("::sensitivity_severity"))!].type).toBe("score");

    // noul=0.97 on direct_pii must survive the nested-answer parsing → policy REDACT.
    expect(typeof r.output === "string" && r.output.includes("[REDACTED_PII")).toBe(true);
  });
});
