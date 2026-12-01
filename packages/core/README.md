# veilgate

Hybrid **regex + Jev (TypeSafe System One)** PII/DLP redaction engine. Framework-agnostic,
mock-first, and fully testable offline with **no API key**.

`core` **decides and transforms only** — it detects PII/secrets, replaces redactable spans with
typed placeholders, and returns a decision per span. It never calls a destination LLM, never
dispatches to a local LLM, and never throws a 403; `REROUTE_LOCAL` and `BLOCK` surface as
decisions/flags for your gateway/middleware to act on.

## Install

```sh
npm install veilgate
```

## Usage

```ts
import { redact, rehydrate } from "veilgate";

// Mock mode (default): no network, no API key — great for tests and local dev.

// Regex fast-path strips a secret in place (sub-span):
(await redact("deploy with key AKIAIOSFODNN7EXAMPLE")).output;
// => "deploy with key [REDACTED_AWS_KEY_1]"

// A PII span is redacted whole (granularity = one span/sentence) and round-trips:
const r = await redact("My name is Alice Johnson.");
r.output;                               // "[REDACTED_PII_1]"
r.blocked;                              // false
r.decisions;                            // per-span { action, via, detectors?, placeholder? }
r.stats;                                // { spans, regexRedactions, jevSpans, jevCalls, actions }
rehydrate(r.output as string, r.vault); // "My name is Alice Johnson."

// Credentials trip a BLOCK — your caller refuses to forward:
(await redact("the admin password is hunter2")).blocked; // true
```

**Granularity:** the regex fast-path redacts matched *substrings*; a policy `REDACT_AND_FORWARD`
replaces the *whole span* it fires on (spans are sentences / JSON field values / chat turns). Finer
entity-level redaction is a future enhancement.

### The pipeline

1. **Chunk** — text / JSON / chat → spans (with offset-safe reassembly).
2. **Regex fast-path** — AWS/GCP/Azure keys, JWT, SSN, Luhn-checked cards → redacted locally,
   zero latency, before anything leaves the process.
3. **Jev evaluation** — residual spans batched under a token budget into `systemOne()`; four
   `noul` detectors + one `score`. The full document is passed as ambient `state` (sliding-window
   context), built from the **post-regex** payload so locally-stripped secrets are never sent.
4. **Policy** — priority-ordered rules (`BLOCK > REDACT_AND_FORWARD > REROUTE_LOCAL > ALLOW`),
   thresholds are config.
5. **Vault** — reversible, typed placeholders; `rehydrate()` round-trips.

### Modes

| Mode | Network | Needs key | Use |
|------|---------|-----------|-----|
| `mock` (default) | none | no | tests, CI, local dev, benchmarking the pipeline |
| `live` | Jev API | yes (`TYPESAFE_API_KEY`) | production evaluation |

```ts
await redact(payload, { mode: "live", jev: { model: "jev-1.13.0" } });
```

> **Live mode is not yet covered by integration tests.** The built-in client wraps
> `@typesafe-ai/sdk` on a best-effort basis against the documented `systemOne()` + `noul`/`score`
> API; verify the request/response mapping against your installed SDK version, or inject your own
> verified client:
> ```ts
> await redact(payload, { mode: "live", client: myVerifiedJevClient });
> ```
> The `mock` path is the tested contract.

### Policy

```ts
import { redact, DEFAULT_POLICY, type Policy } from "veilgate";

const strict: Policy = {
  name: "strict",
  rules: [
    { detector: "direct_pii", op: "gt", threshold: 0.15, action: "REDACT_AND_FORWARD", placeholderType: "PII" },
    ...DEFAULT_POLICY.rules,
  ],
};
await redact(payload, { policy: strict });
```

## Scope

This package is the engine. Policy presets (`gdpr-strict`, `hipaa-safe-harbor`), framework
middlewares (Vercel AI SDK, LangChain, HTTP proxy, MCP), the CLI/benchmark suite, a Redis-backed
vault, and the Python port are separate packages built on top of it.

## Security note

Server-side only — never ship your `TYPESAFE_API_KEY` to a browser. In the browser, call a
server-side proxy that runs `redact()`.
