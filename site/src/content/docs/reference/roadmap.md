---
title: Roadmap
description: What Veilgate ships today, and what is planned next — the MCP interceptor, a Redis-backed vault, a Python port, and verifying the live-mode adapter.
---

## Delivered

A pnpm workspace monorepo of six packages, **113 tests**, all type-checking against real
dependency types.

| Package | npm name | Tests |
|---|---|---|
| Core | `veilgate` | 48 |
| Policy | `veilgate-policy` | 19 |
| HTTP proxy | `veilgate-proxy` | 10 |
| Vercel AI SDK | `veilgate-ai-sdk` | 10 |
| LangChain | `veilgate-langchain` | 11 |
| CLI | `veilgate-cli` | 15 |

Each package was built test-first (red → green) and passed a per-cycle security review.

## Planned

:::note
Priorities, not promises — the order can change based on what people actually need.
:::

- **MCP interceptor** (`middleware-mcp`) — redact tool-call parameters flowing through the
  Model Context Protocol.
- **Redis-backed vault** — durable, shared re-hydration across processes and instances (the
  vault is in-memory today).
- **Python port** — `Veilgate` on PyPI, mirroring the TypeScript core.
- **Live-mode adapter verification** — the built-in wrapper around `@typesafe-ai/sdk` is the one
  piece still pending verification against the real SDK types. Mock mode and injected clients are
  complete and tested; see [Mock vs. live mode](../../guides/modes).
- **Streaming redaction** — redact-plus-re-hydrate over a live token stream, so the Vercel AI
  SDK `wrapStream` path can forward instead of failing closed.

## Known limits

:::caution
The live Jev adapter should not be relied on in production until its verification lands. For
production today, inject a verified client via `redact(payload, { mode: "live", client })`.
:::
