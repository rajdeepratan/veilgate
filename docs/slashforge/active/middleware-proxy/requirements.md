# jev-redact proxy/gateway middleware — Requirements

## Goal
Build `packages/middleware-proxy` (`@typesafe-ai/jev-redact-proxy`): a framework-agnostic redaction
gateway that sits between an application and an LLM — redacting, rerouting, or blocking each request
per policy — plus a dependency-free Node HTTP handler so it runs as a real proxy.

## Problem
`core` + `policy` decide and transform, but nothing wires them into the request lifecycle: redact
the outbound payload, pick a destination by the decisions (cloud vs local vs refuse), and re-hydrate
the model's response so the end user still sees the real values. Teams need that gateway, and a way
to run it over HTTP without adopting a specific web framework.

## Behaviour
```ts
import { runGateway, createHttpHandler, GatewayBlockedError } from "@typesafe-ai/jev-redact-proxy";
import { PRESETS } from "@typesafe-ai/jev-redact-policy";

const options = {
  policy: PRESETS["balanced"],
  forward: async (redacted) => ({ text: await callOpenAI(redacted) }),   // cloud: gets the REDACTED payload
  reroute: async (original) => ({ text: await callOllama(original) }),   // local: gets the ORIGINAL payload
};

const result = await runGateway(userPayload, options);
// { status: "forwarded" | "rerouted", text, decisions, raw? }   (text is re-hydrated on the forward path)
```

**Request-level routing** (precedence `BLOCK > REROUTE_LOCAL > FORWARD`), decided from the per-span
decisions of one `redact()` call:

- Any span **BLOCK** → throw `GatewayBlockedError` (reason `"policy_block"`). The caller returns 403.
- Else any span **REROUTE_LOCAL** → call `reroute(originalPayload)` and return its response
  (`status:"rerouted"`). The local model is the trusted destination, so it receives the **original**
  payload. If no `reroute` handler is configured → throw `GatewayBlockedError` (reason
  `"reroute_unavailable"`) — **fail closed**, never forward un-rerouted sensitive context to cloud.
- Else → call `forward(redactedOutput)`, then **re-hydrate** the response text via the vault so the
  end user sees original values while the cloud model never did (`status:"forwarded"`).

`createHttpHandler(options)` returns a `(req, res)` handler (Node `http`-compatible, no framework
dep): it reads the JSON request body as the payload, runs the gateway, writes the JSON result, and
responds **403** with `{ error, reason, decisions }` on `GatewayBlockedError` (500 on other errors).

## Constraints & out of scope
- **In scope:** `runGateway`, `GatewayBlockedError`, `createHttpHandler` + JSON body reader, full
  unit + HTTP-integration tests.
- **Out of scope:** Vercel AI SDK / LangChain / MCP adapters, streaming responses, the CLI, Python,
  Redis — later cycles. Framework adapters (Express/Fastify) are thin follow-ons on the same handler.
- Depends on `@typesafe-ai/jev-redact` and `@typesafe-ai/jev-redact-policy` (workspace). **No runtime
  dependency on any web framework** — only Node stdlib `http`. Node 22+, ESM, TS strict.
- `forward`/`reroute` are injected (no HTTP client baked in) — keeps the gateway testable with mocks
  and provider-agnostic.

## Success criteria
- `runGateway` with a benign payload calls `forward` with the redacted output and returns the
  **re-hydrated** text (asserted: cloud saw a placeholder, result text has the original).
- A credentials payload (BLOCK) throws `GatewayBlockedError` with reason `"policy_block"`; `forward`
  is never called.
- A REROUTE payload with a `reroute` handler returns `status:"rerouted"` from the original payload;
  the same payload with no `reroute` handler throws reason `"reroute_unavailable"` and never forwards.
- `createHttpHandler` over a real `http.Server`: a benign POST returns 200 with re-hydrated text; a
  credentials POST returns 403 with `reason:"policy_block"`.
- `pnpm -r lint && test && build` green across the workspace.
