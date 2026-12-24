---
name: engine
description: Core redaction-engine invariants — decide+transform, fail-closed, policy priority, vault
paths:
  - "packages/core/**/*.ts"
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

The core (`veilgate`) is the trust boundary. Its invariants are **non-negotiable** —
see `docs/slashforge/constitution.md`. This file is the day-to-day working detail.

## Pure decide-and-transform

- `redact()` **never calls a destination model** and **never throws on a block**. A `BLOCK` sets
  `blocked: true` on the result; the caller refuses to forward. Integrations decide how a block
  surfaces (a 403, a thrown `GatewayBlockedError`/`RedactionBlockedError`).
- The pipeline is: chunk → regex fast-path → Jev evaluation → policy engine → vault → output.

## Fail-closed — never a silent ALLOW

- A Jev error forces at least `REROUTE_LOCAL`; it is never downgraded to `ALLOW`
  (`jev/adapter.ts`, `failClosed`).
- Any `catch` around evaluation must preserve this. Do not add a path that turns an error into
  `ALLOW`.

## Post-regex payload to Jev

- The regex fast-path runs **before** Jev; Jev (`systemOne()`) is only ever sent the **post-regex**
  spans, so a locally stripped secret is never transmitted. This is covered by
  `test/redact.test.ts` ("live mode never sends a regex-stripped secret to Jev"). Keep that true.

## Policy priority

- Actions resolve by `ACTION_PRIORITY` (`types.ts`): `BLOCK (3) > REDACT_AND_FORWARD (2) >
  REROUTE_LOCAL (1) > ALLOW (0)`. Highest wins when several rules fire for one span.

## Config, not constants

- Model id, `baseUrl`, price (`inputPricePerMTok`) and thresholds are **config** (`JevConfig`,
  `PolicyRule.threshold`), injected — never hardcoded literals in the decision path.

## Reversible vault

- Redactions store placeholder → original in the vault; `rehydrate()` must round-trip exactly,
  resolving nested placeholders until stable. Never make a redaction lossy.
