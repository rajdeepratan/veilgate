---
title: Architecture
description: How Veilgate is built, drawn out — the trust boundary, the one-direction dependency graph, and the two detection subsystems inside the core engine.
---

Veilgate is one framework-agnostic **core engine** wrapped in thin integrations. The drawings
below show the three things the code is shaped around: a **trust boundary** that originals
never cross, a dependency graph that points **one way**, and a core that runs **two detection
subsystems** into a single decision.

## The trust boundary

<div class="arch arch-stack">
  <div class="arch-node"><b>Your application</b><small>support bot · RAG · agent · gateway</small></div>
  <div class="arch-dn"><b>↓ redact(payload, policy)</b></div>
  <div class="arch-layer">
    <span class="cap">Integration layer</span>
    <div class="arch-grid">
      <span>veilgate-proxy</span>
      <span>veilgate-ai-sdk</span>
      <span>veilgate-langchain</span>
      <span>veilgate-cli</span>
    </div>
  </div>
  <div class="arch-dn">↓ same call, every runtime</div>
  <div class="arch-layer is-core">
    <span class="cap">Core engine · veilgate</span>
    <div class="arch-pipe">
      <span>chunk</span><i>→</i><span>regex</span><i>→</i><span>policy</span><i>→</i><span>vault</span>
    </div>
    <div class="arch-eval">evaluation call ⟷ <b>TypeSafe Jev</b> · sees the post-regex spans, returns calibrated P ∈ [0,1] <span class="mock-note">— or the <b>mock</b>, which uses fixtures and calls nothing</span></div>
  </div>
  <div class="arch-bound"><span>trust boundary · the protected cloud model only ever sees <span class="arch-bar">[REDACTED_*]</span></span></div>
  <div class="arch-cloud">
    <span><b>Cloud LLM</b> <small>forward · OpenAI / Anthropic / Gemini — redacted payload only</small></span>
    <span class="mock"><b>Local model</b> <small>reroute · trusted, receives the original</small></span>
  </div>
  <div class="arch-dn up"><b>↑ rehydrate(reply)</b> — originals restored for the user</div>
</div>

The core runs inside your boundary. It strips regex-detectable secrets locally, then asks **Jev**
to score the spans that are left — Jev (TypeSafe's evaluator) sees that post-regex text, while
the built-in **mock** sees nothing and answers from fixtures. Only after the decision does the
core redact: the frontier **cloud model you are protecting** receives the placeholder payload and
nothing else, while a `REROUTE_LOCAL` span is handed to a trusted local model in the clear. On the
way back, the vault restores the originals for the user.

## One direction of dependency

<div class="arch arch-hub">
  <div class="arch-hub-row">
    <span>veilgate-policy</span>
    <span>veilgate-proxy</span>
    <span>veilgate-ai-sdk <em>· ai 7+</em></span>
    <span>veilgate-langchain <em>· @langchain/core</em></span>
    <span>veilgate-cli <em>· + policy</em></span>
  </div>
  <div class="arch-hub-join"></div>
  <div class="arch-hub-core"><b>veilgate</b><small>the core engine — redact() / rehydrate()</small></div>
</div>

Dependencies run one way. Every package depends on `veilgate` through a `workspace:*` link, and
nothing depends on an integration — so an adapter can be added or dropped without touching the
engine, and the engine has no knowledge of any runtime it is wired into. The one extra edge is
the CLI, which also pulls in `veilgate-policy` to load its presets. Each adapter is small —
roughly 150–210 lines — doing only the glue: redact the inbound payload, forward the redacted
output, re-hydrate the reply.

## Inside the core

<div class="arch arch-core-map">
  <div class="arch-node"><b style="font-size:13px">spans</b><small>sentences · fields · chat turns</small></div>
  <i>→</i>
  <div class="arch-paths">
    <div class="arch-path det"><b>regex fast-path</b><small>AWS · GCP · Azure · JWT · SSN · cards — local, zero cost</small></div>
    <div class="arch-path sem"><b>Jev adapter</b><small>one systemOne() call, or the mock — calibrated P ∈ [0,1]</small></div>
  </div>
  <i>→</i>
  <div class="arch-decide">
    <div class="arch-node"><b style="font-size:13px">policy engine</b><small>highest-priority action wins</small></div>
    <div class="arch-outs"><span class="chip allow">Allow</span><span class="chip redact">Redact</span><span class="chip reroute">Reroute</span><span class="chip block">Block</span></div>
    <div class="arch-node"><b style="font-size:13px">vault</b><small>placeholder → original, for re-hydration</small></div>
  </div>
</div>

Two detection subsystems run into one decision. The **deterministic** path (regex) settles
high-confidence secrets locally, for free; whatever is left goes to the **semantic** path
(Jev, or its mock) for a calibrated judgement. The policy engine turns those signals into one
action per span, and the vault keeps every redaction reversible so re-hydration is exact.

## Why it's shaped this way

- **Pure decide-and-transform.** The core never calls your destination and never throws on a
  block — it sets a `blocked` flag and leaves the refusal to the caller, which keeps it fully
  testable.
- **Fail-closed.** A Jev error never comes back as `ALLOW` — the affected spans are forced to at
  least a `REROUTE_LOCAL`; a reroute with no local handler and a stream that can't be inspected
  both refuse the request outright. Never a silent allow.
- **Config, not constants.** Model id, price and thresholds are passed in, so a deployment tunes
  risk without forking the engine.
- **Mock-first.** The deterministic runtime ships with the core, so CI and local dev need no
  network and no key.

:::tip[Next]
See [The policy model](./policy-model) for how overlapping rules resolve, or
[The pipeline](../guides/pipeline) for the per-stage flow a payload takes through the core.
:::
