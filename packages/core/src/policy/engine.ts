import { ACTION_PRIORITY } from "../types.js";
import type { Action, DetectorResult, Op, Policy, PolicyRule } from "../types.js";

function compare(value: number, op: Op, threshold: number): boolean {
  switch (op) {
    case "gt":
      return value > threshold;
    case "gte":
      return value >= threshold;
    case "lt":
      return value < threshold;
    case "lte":
      return value <= threshold;
  }
}

export interface PolicyDecision {
  action: Action;
  /** The rule that set the winning action; absent when the result is the ALLOW floor. */
  rule?: PolicyRule;
}

/**
 * Evaluate a span's detector probabilities against a policy. Every rule whose condition holds
 * proposes its action; the highest-priority proposal wins (first-in-order breaks ties). When no
 * rule fires, the result is ALLOW with no rule.
 */
export function evaluate(detectors: DetectorResult, policy: Policy): PolicyDecision {
  let winner: PolicyRule | undefined;
  for (const rule of policy.rules) {
    if (!compare(detectors[rule.detector], rule.op, rule.threshold)) continue;
    if (winner === undefined || ACTION_PRIORITY[rule.action] > ACTION_PRIORITY[winner.action]) {
      winner = rule;
    }
  }
  return winner ? { action: winner.action, rule: winner } : { action: "ALLOW" };
}
