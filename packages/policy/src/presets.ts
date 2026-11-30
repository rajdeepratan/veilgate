import { DEFAULT_POLICY } from "veilgate";
import type { Policy } from "veilgate";

export type PresetName = "balanced" | "gdpr-strict" | "hipaa-safe-harbor" | "soc2-secrets";

/** Recursively freeze a policy so a preset can't be mutated (and can't corrupt a shared source). */
function deepFreeze(policy: Policy): Policy {
  policy.rules.forEach((rule) => Object.freeze(rule));
  Object.freeze(policy.rules);
  return Object.freeze(policy);
}

/**
 * GDPR-leaning: minimise personal data leaving the boundary. Redacts direct PII aggressively and
 * reroutes anything that could re-identify a person.
 */
const GDPR_STRICT: Policy = {
  name: "gdpr-strict",
  rules: [
    { detector: "credentials_or_secrets", op: "gt", threshold: 0.9, action: "BLOCK" },
    { detector: "direct_pii", op: "gt", threshold: 0.3, action: "REDACT_AND_FORWARD", placeholderType: "PII" },
    { detector: "credentials_or_secrets", op: "gt", threshold: 0.5, action: "REDACT_AND_FORWARD", placeholderType: "SECRET" },
    { detector: "regulated_health_or_financial", op: "gt", threshold: 0.3, action: "REROUTE_LOCAL" },
    { detector: "direct_pii", op: "gte", threshold: 0.1, action: "REROUTE_LOCAL" },
    { detector: "contextual_quasi_identifier", op: "gte", threshold: 0.1, action: "REROUTE_LOCAL" },
    { detector: "sensitivity_severity", op: "gt", threshold: 0.5, action: "REROUTE_LOCAL" },
  ],
};

/**
 * HIPAA Safe-Harbor-leaning: PHI must not reach a public cloud model. Blocks strong health/financial
 * signals, reroutes weaker ones, and redacts direct identifiers at a low threshold.
 */
const HIPAA_SAFE_HARBOR: Policy = {
  name: "hipaa-safe-harbor",
  rules: [
    { detector: "regulated_health_or_financial", op: "gt", threshold: 0.5, action: "BLOCK" },
    { detector: "credentials_or_secrets", op: "gt", threshold: 0.9, action: "BLOCK" },
    { detector: "direct_pii", op: "gt", threshold: 0.15, action: "REDACT_AND_FORWARD", placeholderType: "PII" },
    { detector: "credentials_or_secrets", op: "gt", threshold: 0.5, action: "REDACT_AND_FORWARD", placeholderType: "SECRET" },
    { detector: "regulated_health_or_financial", op: "gte", threshold: 0.15, action: "REROUTE_LOCAL" },
    { detector: "direct_pii", op: "gte", threshold: 0.05, action: "REROUTE_LOCAL" },
    { detector: "contextual_quasi_identifier", op: "gte", threshold: 0.1, action: "REROUTE_LOCAL" },
  ],
};

/**
 * SOC 2-leaning: focus on secrets and credentials. Blocks credential exposure outright and strips
 * confident PII.
 */
const SOC2_SECRETS: Policy = {
  name: "soc2-secrets",
  rules: [
    { detector: "credentials_or_secrets", op: "gt", threshold: 0.5, action: "BLOCK" },
    { detector: "credentials_or_secrets", op: "gte", threshold: 0.2, action: "REDACT_AND_FORWARD", placeholderType: "SECRET" },
    { detector: "direct_pii", op: "gt", threshold: 0.8, action: "REDACT_AND_FORWARD", placeholderType: "PII" },
    { detector: "regulated_health_or_financial", op: "gt", threshold: 0.8, action: "REROUTE_LOCAL" },
  ],
};

/**
 * Built-in presets. These are documented, tunable starting points — not certified compliance.
 * Benchmark thresholds against your own domain data before enabling blocking modes.
 */
export const PRESETS: Readonly<Record<PresetName, Policy>> = Object.freeze({
  // Copy core's rules so freezing a preset never mutates core's shared DEFAULT_POLICY.
  balanced: deepFreeze({ name: "balanced", rules: DEFAULT_POLICY.rules.map((r) => ({ ...r })) }),
  "gdpr-strict": deepFreeze(GDPR_STRICT),
  "hipaa-safe-harbor": deepFreeze(HIPAA_SAFE_HARBOR),
  "soc2-secrets": deepFreeze(SOC2_SECRETS),
});

/** Look up a preset by name, or throw listing the valid names. */
export function getPreset(name: string): Policy {
  const preset = (PRESETS as Record<string, Policy>)[name];
  if (!preset) {
    throw new Error(`unknown preset "${name}"; valid: ${Object.keys(PRESETS).join(", ")}`);
  }
  return preset;
}
