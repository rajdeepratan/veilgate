# jev-redact policy preset package — Plan

## Approach
Add `packages/policy` to the workspace. It consumes core's `Policy` types, ships four named presets,
and provides `loadPolicy`/`definePolicy` with a single shared validator. YAML and JSON strings are
both parsed by the `yaml` package (JSON is a subset of YAML), so one code path covers both.

## Tech stack
- `@typesafe-ai/jev-redact` (workspace:\*) — types + `DEFAULT_POLICY` (re-exported as `balanced`).
- `yaml` — parse YAML/JSON policy sources.
- vitest, tsup, tsc — same toolchain as core.

## Global constraints
- Node 22+, ESM, TS strict. (from requirements.md)
- Presets produce the core `Policy` type unchanged — no divergent policy shape. (from requirements.md)
- No silent coercion: invalid input throws `PolicyValidationError`. (from requirements.md)
- No changes to `packages/core` (its types are already public).
- Core must be built (`dist/`) before policy tests resolve `@typesafe-ai/jev-redact`; the root
  `pnpm -r build` and verify step handle this.

## Files
- Create `packages/policy/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}` (Task 1).
- Create `packages/policy/src/index.ts` — temp `VERSION` (Task 1), full public surface (Task 5).
- Create `packages/policy/src/presets.ts` — `PRESETS`, `getPreset`, the four presets (Task 2).
- Create `packages/policy/src/validate.ts` — `PolicyValidationError`, `validatePolicy` (Task 3).
- Create `packages/policy/src/load.ts` — `loadPolicy`, `definePolicy` (Task 4).
- Tests under `packages/policy/test/*.test.ts` (one per task; integration in Task 5).

## Risks & edge cases
- **extends ordering:** inherited rules come first, the policy's own rules after, so on an
  action-priority tie the author's rule wins (first-in-order tie-break in core's engine). Tested.
- **YAML parsing a JSON string:** relies on JSON ⊂ YAML; covered by a test asserting YAML, JSON and
  object sources yield the same `Policy`.
- **Partial/garbage input:** a non-object, missing `name`, empty `rules`, out-of-range threshold,
  bad detector/op/action, or unknown preset name each throw `PolicyValidationError` with a located
  message. One test per case.
- **Core not built:** policy tests import core at runtime; verify builds core first.

## Test strategy
Unit tests for presets (shape + getPreset errors), validation (one per failure mode + a happy
path), and loading (YAML/JSON/object equivalence + extends). An integration test runs core's
`redact()` with `PRESETS["hipaa-safe-harbor"]` vs `balanced` and asserts the HIPAA preset blocks a
health span the balanced preset only reroutes. `pnpm -r lint && test && build` is the gate.
