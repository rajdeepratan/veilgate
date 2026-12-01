# veilgate-policy

Compliance **presets** (GDPR / HIPAA / SOC 2) and a declarative **YAML/JSON policy loader** for
[`veilgate`](../core). Produces the core `Policy` type unchanged.

> Presets are documented, **tunable starting points — not certified compliance.** Benchmark the
> thresholds against your own domain data before enabling blocking modes.

## Install

```sh
npm install veilgate veilgate-policy
```

## Presets

```ts
import { redact } from "veilgate";
import { PRESETS } from "veilgate-policy";

await redact(payload, { policy: PRESETS["hipaa-safe-harbor"] });
```

| Preset | Leans toward |
|--------|--------------|
| `balanced` | core's default — redact confident PII/secrets, reroute the ambiguous |
| `gdpr-strict` | minimise personal data leaving the boundary; low PII thresholds |
| `hipaa-safe-harbor` | PHI must not reach a public model; **blocks** strong health/financial signals |
| `soc2-secrets` | secrets/credentials first; blocks credential exposure outright |

Every preset is deep-frozen; mutating one is a no-op (and never affects core's default).

## Declarative policies

`loadPolicy` accepts a YAML string, a JSON string, or a plain object (JSON is parsed by the YAML
parser, so one path covers both). `extends` inherits a preset's rules; the policy's own rules come
after, so they win action-priority ties.

```ts
import { loadPolicy } from "veilgate-policy";

const policy = loadPolicy(`
name: my-policy
extends: gdpr-strict
rules:
  - { detector: credentials_or_secrets, op: gt, threshold: 0.4, action: BLOCK }
`);

await redact(payload, { policy });
```

`definePolicy(policy)` validates a programmatic policy and returns a frozen copy.

## Validation

Every loader validates: `detector` ∈ the five detectors, `op` ∈ `gt|gte|lt|lte`, `threshold` a
finite number in `[0, 1]`, `action` ∈ `ALLOW|REDACT_AND_FORWARD|REROUTE_LOCAL|BLOCK`, a non-empty
`name`, and a non-empty `rules` array. Invalid input throws `PolicyValidationError` with a message
naming the offending rule index and field — no silent coercion.

```ts
import { PolicyValidationError } from "veilgate-policy";
```

## API

`PRESETS`, `getPreset(name)`, `loadPolicy(source, opts?)`, `definePolicy(policy)`,
`validatePolicy(input)`, `PolicyValidationError`, and the `PresetName` / `LoadOptions` types.
