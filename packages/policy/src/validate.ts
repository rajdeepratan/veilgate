import type { Action, DetectorName, Op, Policy, PolicyRule } from "veilgate";

/** Thrown when a policy (or a rule in it) is structurally invalid. */
export class PolicyValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PolicyValidationError";
  }
}

const DETECTORS = new Set<DetectorName>([
  "direct_pii",
  "contextual_quasi_identifier",
  "credentials_or_secrets",
  "regulated_health_or_financial",
  "sensitivity_severity",
]);
const OPS = new Set<Op>(["gt", "gte", "lt", "lte"]);
const ACTIONS = new Set<Action>(["ALLOW", "REDACT_AND_FORWARD", "REROUTE_LOCAL", "BLOCK"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateRule(input: unknown, index: number): PolicyRule {
  if (!isRecord(input)) {
    throw new PolicyValidationError(`rule[${index}] must be an object`);
  }
  const { detector, op, threshold, action, placeholderType } = input;

  if (typeof detector !== "string" || !DETECTORS.has(detector as DetectorName)) {
    throw new PolicyValidationError(`rule[${index}].detector is invalid: ${JSON.stringify(detector)}`);
  }
  if (typeof op !== "string" || !OPS.has(op as Op)) {
    throw new PolicyValidationError(`rule[${index}].op is invalid: ${JSON.stringify(op)}`);
  }
  if (typeof threshold !== "number" || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new PolicyValidationError(
      `rule[${index}].threshold must be a number in [0,1]: ${JSON.stringify(threshold)}`,
    );
  }
  if (typeof action !== "string" || !ACTIONS.has(action as Action)) {
    throw new PolicyValidationError(`rule[${index}].action is invalid: ${JSON.stringify(action)}`);
  }

  const rule: PolicyRule = {
    detector: detector as DetectorName,
    op: op as Op,
    threshold,
    action: action as Action,
  };
  if (placeholderType !== undefined) {
    if (typeof placeholderType !== "string") {
      throw new PolicyValidationError(`rule[${index}].placeholderType must be a string`);
    }
    rule.placeholderType = placeholderType;
  }
  return Object.freeze(rule);
}

/** Validate an untrusted value as a `Policy`, returning a deep-frozen copy or throwing. */
export function validatePolicy(input: unknown): Policy {
  if (!isRecord(input)) {
    throw new PolicyValidationError("policy must be an object");
  }
  if (typeof input.name !== "string" || input.name.length === 0) {
    throw new PolicyValidationError("policy.name must be a non-empty string");
  }
  if (!Array.isArray(input.rules) || input.rules.length === 0) {
    throw new PolicyValidationError("policy.rules must be a non-empty array");
  }
  const rules = input.rules.map((rule, index) => validateRule(rule, index));
  return Object.freeze({ name: input.name, rules: Object.freeze(rules) }) as Policy;
}
