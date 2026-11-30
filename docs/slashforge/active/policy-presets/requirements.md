# jev-redact policy preset package — Requirements

## Goal
Build `packages/policy` (`@typesafe-ai/jev-redact-policy`): named compliance presets plus a
declarative YAML/JSON policy loader with validation, all producing the core `Policy` type.

## Problem
`packages/core` ships one `DEFAULT_POLICY` ("balanced") and the raw rule mechanism, but no
compliance-oriented presets and no way to declare a policy as config. Teams need `gdpr-strict`,
`hipaa-safe-harbor`, `soc2-secrets` out of the box, the ability to author/override policies in
YAML or JSON (per the spec's "declarative YAML/JSON threshold configuration"), and validation so a
malformed policy fails fast instead of silently mis-routing sensitive data.

## Behaviour
```ts
import { PRESETS, getPreset, loadPolicy, definePolicy } from "@typesafe-ai/jev-redact-policy";
import { redact } from "@typesafe-ai/jev-redact";

await redact(payload, { policy: PRESETS["hipaa-safe-harbor"] });

// Declarative config (YAML or JSON), with preset inheritance:
const policy = loadPolicy(`
name: my-policy
extends: gdpr-strict
rules:
  - { detector: credentials_or_secrets, op: gt, threshold: 0.4, action: BLOCK }
`);

// Programmatic, validated:
const p = definePolicy({ name: "x", rules: [{ detector: "direct_pii", op: "gt", threshold: 0.8, action: "REDACT_AND_FORWARD" }] });
```

- `PRESETS`: a frozen record of `balanced` (core's default), `gdpr-strict`, `hipaa-safe-harbor`,
  `soc2-secrets`. `getPreset(name)` returns one or throws a listing the valid names.
- `loadPolicy(source, opts?)`: accept a YAML string, a JSON string, or a plain object; resolve an
  optional `extends: <presetName>` (inherited rules first, then the policy's own, so later rules
  win on action-priority ties); validate; return a `Policy`.
- `definePolicy(policy)`: validate a programmatic policy and return it (frozen).
- **Validation** (shared): every rule's `detector` is a valid `DetectorName`, `op` is a valid `Op`,
  `threshold` is a finite number in `[0, 1]`, `action` is a valid `Action`, `name` is a non-empty
  string, `rules` is a non-empty array. On failure, throw a `PolicyValidationError` whose message
  names the offending rule index and field. No silent coercion.

## Constraints & out of scope
- **In scope:** the four presets, `loadPolicy` (YAML + JSON + object, with `extends`),
  `definePolicy`, validation with a typed error, full unit tests.
- **Out of scope:** middlewares, CLI, Python, Redis — later cycles. No changes to `packages/core`
  except (if needed) exporting a type already public.
- Depends on `@typesafe-ai/jev-redact` (workspace) for the `Policy`/`PolicyRule`/`DetectorName`/
  `Op`/`Action` types, and on `yaml` for YAML parsing. Node 22+, ESM, TS strict. Same toolchain
  (vitest, tsup, tsc) as core.
- Presets are **documented, tunable starting points**, not certified compliance — the thresholds
  must be benchmarked per domain (the spec itself requires threshold tuning before blocking modes).

## Success criteria
- `redact(payload, { policy: PRESETS["hipaa-safe-harbor"] })` runs and routes a health-data span
  more strictly than `balanced` does (checkable: same payload, stricter action under the preset).
- `loadPolicy` parses an equivalent policy from YAML, from JSON, and from an object to the same
  `Policy`.
- `loadPolicy` with `extends: gdpr-strict` yields the preset's rules plus the new ones.
- Every validation failure (bad detector, op, threshold out of range, empty rules, unknown preset)
  throws `PolicyValidationError` with a message naming the field/index — asserted per case.
- `pnpm lint`, `pnpm test`, `pnpm build` green for the new package; core's suite still green.
