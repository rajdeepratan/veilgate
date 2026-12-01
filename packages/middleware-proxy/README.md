# veilgate-proxy

A framework-agnostic PII/DLP redaction **gateway** for [`veilgate`](../core), plus a
dependency-free Node HTTP handler. Put it between your app and an LLM: it redacts, reroutes, or
blocks each request, and re-hydrates the model's response.

## Install

```sh
npm install veilgate veilgate-proxy
```

## Gateway

```ts
import { runGateway } from "veilgate-proxy";

const result = await runGateway(userPayload, {
  forward: async (redacted) => ({ text: await callOpenAI(redacted) }), // cloud gets the REDACTED payload
  reroute: async (original) => ({ text: await callOllama(original) }),  // local gets the ORIGINAL payload
});
// { status: "forwarded" | "rerouted", text, decisions, raw? }
```

**Request-level routing** (precedence `BLOCK > REROUTE_LOCAL > FORWARD`):

| Decision in the request | What the gateway does |
|-------------------------|-----------------------|
| any `BLOCK` | throws `GatewayBlockedError` (reason `policy_block`); `forward` is never called |
| any `REROUTE_LOCAL` | calls `reroute(original)`; if no `reroute` handler → throws `reroute_unavailable` (**fail closed**) |
| otherwise | calls `forward(redacted)`, then **re-hydrates** the response so the user sees originals the cloud never did |

## HTTP handler

Runs over Node's `http` with no web-framework dependency (works under Express/Fastify too):

```ts
import { createServer } from "node:http";
import { createHttpHandler } from "veilgate-proxy";
import { PRESETS } from "veilgate-policy";

const handler = createHttpHandler(
  {
    policy: PRESETS["hipaa-safe-harbor"],
    forward: async (p) => ({ text: await callModel(p) }),
  },
  { maxBodyBytes: 1_048_576 }, // 1 MiB default
);

createServer(handler).listen(8787);
```

Responses: **200** `{ status, text, decisions }` on success, **403** `{ error, reason, decisions }`
on a block, **413** on an over-sized body, **500** on any other error. The request JSON body *is* the
payload (a string, chat array, or object).

## Notes

- `forward`/`reroute` are injected — no HTTP client is baked in, so it's provider-agnostic and fully
  testable with mocks (no API key in mock mode).
- Live Jev evaluation: pass `{ mode: "live" }` (and optionally a verified `client`) in the gateway
  options; see the [core README](../core) caveat on the live path.
