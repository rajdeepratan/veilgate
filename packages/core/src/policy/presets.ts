import type { Policy } from "../types.js";

/**
 * The "balanced" default preset. Overlapping bands are intentional and resolved by action
 * priority in the engine (BLOCK > REDACT_AND_FORWARD > REROUTE_LOCAL > ALLOW): e.g. a span with
 * credentials P=0.95 matches both the credentials BLOCK rule and the credentials REDACT rule,
 * and BLOCK wins. Thresholds are config — stricter presets (gdpr-strict, hipaa-safe-harbor) are
 * a later package.
 */
export const DEFAULT_POLICY: Policy = {
  name: "balanced",
  rules: [
    // Critical: block outright.
    { detector: "credentials_or_secrets", op: "gt", threshold: 0.9, action: "BLOCK" },
    { detector: "regulated_health_or_financial", op: "gt", threshold: 0.9, action: "BLOCK" },

    // Confidently redactable PII / secrets: strip and forward.
    { detector: "direct_pii", op: "gt", threshold: 0.8, action: "REDACT_AND_FORWARD", placeholderType: "PII" },
    { detector: "credentials_or_secrets", op: "gt", threshold: 0.5, action: "REDACT_AND_FORWARD", placeholderType: "SECRET" },

    // Ambiguous or non-redactable sensitive context: keep it off the cloud.
    { detector: "regulated_health_or_financial", op: "gt", threshold: 0.5, action: "REROUTE_LOCAL" },
    { detector: "direct_pii", op: "gte", threshold: 0.15, action: "REROUTE_LOCAL" },
    { detector: "contextual_quasi_identifier", op: "gte", threshold: 0.15, action: "REROUTE_LOCAL" },
    { detector: "sensitivity_severity", op: "gt", threshold: 0.7, action: "REROUTE_LOCAL" },
  ],
};
