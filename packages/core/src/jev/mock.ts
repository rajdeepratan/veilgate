import type { DetectorName, DetectorResult } from "../types.js";
import { BASELINE_PROBABILITY, FIXTURES } from "./fixtures.js";

const NOUL_DETECTORS: DetectorName[] = [
  "direct_pii",
  "contextual_quasi_identifier",
  "credentials_or_secrets",
  "regulated_health_or_financial",
];

/**
 * Deterministic offline evaluation used in `mode: "mock"`. Merges fixture contributions by
 * max, floors unmatched detectors at the baseline, and derives `sensitivity_severity` as the
 * strongest Noul signal so severity tracks real risk.
 */
export function evaluateMock(text: string): DetectorResult {
  const result: DetectorResult = {
    direct_pii: BASELINE_PROBABILITY,
    contextual_quasi_identifier: BASELINE_PROBABILITY,
    credentials_or_secrets: BASELINE_PROBABILITY,
    regulated_health_or_financial: BASELINE_PROBABILITY,
    sensitivity_severity: BASELINE_PROBABILITY,
  };
  for (const fixture of FIXTURES) {
    if (fixture.match.test(text)) {
      for (const [detector, value] of Object.entries(fixture.contributes)) {
        const key = detector as DetectorName;
        if (value !== undefined && value > result[key]) result[key] = value;
      }
    }
  }
  result.sensitivity_severity = Math.max(
    result.sensitivity_severity,
    ...NOUL_DETECTORS.map((d) => result[d]),
  );
  return result;
}
