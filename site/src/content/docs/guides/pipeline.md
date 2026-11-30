---
title: The pipeline
description: How Veilgate turns a payload into a routed decision — chunking, the deterministic regex fast-path, speculative Jev evaluation, the priority-ordered policy engine, and re-hydration.
---

Every `redact()` call runs a four-stage hybrid pipeline.

<div class="lad">
<span class="io">INCOMING PAYLOAD · text | JSON | chat[]</span>
<div class="conn"><i></i></div>
<div class="blk"><div class="blk-h"><b>01</b><span>local · zero cost</span></div><div class="blk-b"><span class="blk-t">Chunk + deterministic fast-path</span><ul><li>split into spans: sentences, fields, chat turns</li><li>local regex: AWS, GCP, Azure, JWT, SSN, Luhn-valid cards</li><li>matched spans redacted locally, zero network</li></ul></div></div>
<div class="conn"><i></i><span>spans still needing semantic judgement</span></div>
<div class="blk"><div class="blk-h"><b>02</b><span>one systemOne() call</span></div><div class="blk-b"><span class="blk-t">Speculative parallel fan-out (Jev)</span><ul><li>batch remaining spans into one call</li><li>parallel Noul + Score detectors → calibrated P-values</li></ul></div></div>
<div class="conn"><i></i><span>DetectorResult per span</span></div>
<div class="blk"><div class="blk-h"><b>03</b><span>priority-ordered</span></div><div class="blk-b"><span class="blk-t">Calibrated policy engine</span><span class="mono" style="font-size:12.5px">BLOCK &gt; REDACT_AND_FORWARD &gt; REROUTE_LOCAL &gt; ALLOW</span></div></div>
<div class="conn"><i></i></div>
<div class="blk"><div class="blk-h"><b>04</b><span>reversible</span></div><div class="blk-b"><span class="blk-t">Execute, re-hydrate, audit</span><ul><li>vault maps placeholder → original</li><li>model reply re-hydrated on the way back to the user</li></ul></div></div>
</div>
<p class="fig"><b>Fig. 3.1</b> Stages of a <span class="ic">redact()</span> call. Spans leave stage 01 only if regex could not settle them.</p>

## Stage 1 — chunk + fast-path

The payload is split into spans: sentences for text, field values for JSON, message turns for
chat. Then a local, zero-latency regex pass flags high-confidence patterns — AWS/GCP/Azure
keys, JWTs, SSNs, and Luhn-valid credit cards — and redacts them **before any network call**.

Because these spans are handled locally, they cost nothing against your Jev budget, and the
secret is stripped before it could be sent anywhere — including into Jev's own input.

## Stage 2 — speculative Jev fan-out

Whatever is left (spans that need semantic judgement) is batched into a single
`systemOne()` call. Jev evaluates all five detectors across all spans in one parallel pass and
returns a calibrated `DetectorResult` (each value in `[0,1]`) per span.

## Stage 3 — the policy engine

Each span's detector values are compared against the active [policy](../../reference/policy-model).
When several rules fire for one span, the **highest-priority action wins**:

```
BLOCK (3)  >  REDACT_AND_FORWARD (2)  >  REROUTE_LOCAL (1)  >  ALLOW (0)
```

| Action | What happens |
|---|---|
| `ALLOW` | Span passes through untouched |
| `REDACT_AND_FORWARD` | Span replaced with a typed placeholder; original stored in the vault |
| `REROUTE_LOCAL` | Payload diverted to a trusted local model instead of the cloud |
| `BLOCK` | `blocked` is set; the caller must refuse to forward |

## Stage 4 — re-hydration

Redactions are stored in a reversible **vault** mapping each placeholder to its original value.
When the model's reply comes back, `rehydrate()` restores the originals so the end user sees
real values while the cloud model only ever saw placeholders.

```ts title="roundtrip.ts"
const r = await redact("email Alice Johnson, ssn 123-45-6789");
r.output;                      // "email [REDACTED_PII_1]"  (regex + policy combined)
rehydrate(r.output, r.vault);  // "email Alice Johnson, ssn 123-45-6789"  (exact round-trip)
```

:::note
`rehydrate()` resolves **nested placeholders**: when the regex fast-path redacts a substring and
a policy rule then redacts the enclosing span, the stored value itself contains a placeholder.
Re-hydration loops until stable, so round-trips are exact.
:::
