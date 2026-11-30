# jev-redact proxy/gateway middleware — Plan

## Approach
Add `packages/middleware-proxy`. A framework-agnostic `runGateway(payload, options)` runs one
`redact()`, decides request-level routing from the per-span decisions, and calls injected
`forward`/`reroute` handlers (re-hydrating on the forward path). A thin `createHttpHandler` wraps it
for Node's `http` with no framework dependency.

## Tech stack
- `@typesafe-ai/jev-redact` (workspace:\*) — `redact`, `rehydrate`, types, `JevClient`.
- `@typesafe-ai/jev-redact-policy` (dev only) — presets, for the integration test.
- Node stdlib `http` (types only) — no web framework runtime dep. vitest, tsup, tsc.

## Global constraints
- Node 22+, ESM, TS strict. (from requirements.md)
- No runtime dependency on any web framework — only `@typesafe-ai/jev-redact` + Node stdlib. (from requirements.md)
- `forward`/`reroute` are injected; the gateway bakes in no HTTP client. (from requirements.md)
- **Fail closed:** REROUTE needed with no handler → block, never forward. BLOCK → never call forward. (from requirements.md)
- The local destination (`reroute`) receives the **original** payload; the cloud (`forward`) receives the **redacted** output.

## Files
- Create `packages/middleware-proxy/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}` (Task 1).
- Create `src/index.ts` — temp `VERSION` (Task 1), full surface (Task 4).
- Create `src/gateway.ts` — `runGateway`, `GatewayBlockedError`, gateway types (Task 2).
- Create `src/http.ts` — `createHttpHandler`, JSON body reader (Task 3).
- Tests under `test/*.test.ts` (one per task; integration in Task 4).

## Risks & edge cases
- **Mixed decisions in one request:** routing is request-level with precedence `BLOCK > REROUTE > FORWARD`;
  tested with payloads that trigger each.
- **Reroute without handler:** must fail closed (`reroute_unavailable`), never forward un-rerouted
  sensitive context — tested, asserting `forward` is not called.
- **Re-hydration on forward:** the cloud handler must receive a placeholder and the returned text must
  be re-hydrated — tested by capturing the handler's argument and asserting on both sides.
- **HTTP body parsing:** stream-read + `JSON.parse`; empty body → `{}`; malformed JSON → 500. The
  handler never throws out of the `(req,res)` callback (errors become 4xx/5xx responses).
- **Port binding in tests:** listen on port 0 (OS-assigned), close the server after each test.

## Test strategy
Unit tests for `runGateway`: forward+re-hydrate, block (forward not called), reroute to local with the
original, and fail-closed reroute. HTTP-integration tests drive `createHttpHandler` through a real
`http.Server` with `fetch`: 200 re-hydrated on benign, 403 `policy_block` on credentials, and (Task 4)
403 under the HIPAA preset on health data. `pnpm -r lint && test && build` is the gate.
