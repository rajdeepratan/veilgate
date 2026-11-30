import { parse as parseYaml } from "yaml";
import type { Policy } from "veilgate";
import { getPreset } from "./presets.js";
import { validatePolicy } from "./validate.js";

export interface LoadOptions {
  /** Inherit a preset's rules; overrides an inline `extends` key in the source. */
  extends?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Load a policy from a YAML string, a JSON string, or a plain object, and validate it. An
 * `extends: <presetName>` (inline or via `opts`) prepends that preset's rules, so the policy's own
 * rules come after and win action-priority ties. Throws `PolicyValidationError` (or an unknown-preset
 * error) on invalid input.
 */
export function loadPolicy(source: string | object, opts: LoadOptions = {}): Policy {
  const raw = typeof source === "string" ? parseYaml(source) : source;
  if (!isRecord(raw)) {
    // Defer to the validator for the standard "policy must be an object" error.
    return validatePolicy(raw);
  }

  const extendsName =
    opts.extends ?? (typeof raw.extends === "string" ? raw.extends : undefined);

  if (extendsName !== undefined) {
    const base = getPreset(extendsName); // throws on unknown preset
    const ownRules = Array.isArray(raw.rules) ? raw.rules : [];
    return validatePolicy({
      name: typeof raw.name === "string" ? raw.name : base.name,
      rules: [...base.rules, ...ownRules],
    });
  }

  // validatePolicy reads only `name` and `rules`; any stray `extends` key is ignored.
  return validatePolicy(raw);
}

/** Validate a programmatic policy, returning a frozen copy. */
export function definePolicy(policy: Policy): Policy {
  return validatePolicy(policy);
}
