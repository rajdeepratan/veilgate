# Docs site: humanize the copy — Plan

## Approach

This is a copy-only edit to three site files. Remove the header tagline, trim five home-page
punchlines, re-scope the "Fig." labels, and replace the staged section-3 traces with verbatim
output from `examples/serve.mjs` and `veilgate bench`. Add a short known-limitations list after
the specifications table. All styling reuses existing classes (`.listing`, `.dim`, `.lbl`,
`.ph`, `.fig`, `.feat`, `.label`, `.hand`).

## Global constraints

- Site only (`site/`); no README, SVG, og.png, library or design-token changes.
- Every number and log line comes from a command run on this commit; nothing invented.
- No layout changes; existing classes only.

## Files

- Modify `site/src/components/Header.astro:18`: `MIT, Node {nodeFloor}, made by a human` →
  `MIT, Node {nodeFloor}`.
- Modify `site/src/pages/index.astro`:
  - hero note → `never leaves your server.`
  - hero caption → plain `One request, three views.` (no `<b>Fig. 1</b>`)
  - signal-path caption → `<b>Fig. 1</b> Signal path of a <span class="ic">redact()</span> call.`
  - re-hydrate line → `<b>Re-hydrate.</b> The reply is restored on the way back.`
  - section 3 retitled `Two real runs, mock mode`
  - left listing = serve capture; right listing = bench capture, each with a plain caption
  - known-limitations block (label + `ul.feat`) under the specs footnote
  - delete the closing caption `<p class="fig">Even the accident …</p>`
- `site/src/content/docs/guides/pipeline.md`: unchanged (keeps Fig. 3.1).

### Section 3 content (verbatim captures, recaptured during implementation)

Left listing: `pnpm serve` with the Alice curl.

```
$ curl -sX POST localhost:8787 -d '"email Alice Johnson, ssn 123-45-6789"'
{"status":"forwarded","text":"Thanks — your message was processed.",
 "decisions":[
  {"action":"REDACT_AND_FORWARD","via":"regex","regexType":"SSN","placeholder":"[REDACTED_SSN_1]"},
  {"action":"REDACT_AND_FORWARD","via":"jev","detectors":{"direct_pii":0.9, …},"placeholder":"[REDACTED_PII_1]"}]}
server log:
  → sent to cloud model (redacted): [REDACTED_PII_1]
```

The capture is trimmed only with `…` for elided detector keys. Caption: "The SSN matched the
regex first, then the mock flagged the whole span as PII, so the cloud got one placeholder and
not even the word 'email'. Live Jev scores spans the same way."

Right listing: `veilgate bench apps/cli/fixtures/sample.jsonl`, one block per preset (policy,
precision/recall/f1, p50/p95). Caption: "8 labelled rows, mock mode, no network. The 1.00s
mean the wiring works, not that it's accurate. soc2-secrets misses "the VP of Sales who moved to Austin" because it has no rule for contextual
identifiers." (The first draft said it skips names; checking the preset proved that wrong.)

The soc2 claim is checked before it ships: confirm the missed row is a PII row, and that the
soc2-secrets preset has no `direct_pii` rule. If either is false, the caption only states the
number.

### Known limitations block

Label: `Known limitations`. Items:

- The built-in live Jev adapter hasn't been verified end to end against the real API. Mock mode is fully tested.
- Presets are starting points, not certified for GDPR, HIPAA or SOC 2.
- Mock mode redacts a flagged span whole, not just the sensitive words.
- Streaming responses are refused, not redacted.
- The vault is in-memory and lives for one call.
- The bench fixture is 8 rows.

## Risks & edge cases

- Long JSON in the serve listing may overflow on mobile. `.listing pre` already scrolls
  horizontally; check this at mobile width.
- The serve output order and probabilities come from the mock, so they are deterministic.
  Latency in the bench varies; quote one actual run.
- Accidental deletion of a `Fig.` still referenced elsewhere: grep confirms only two remain.

## Test strategy

No unit tests: the change is site copy. Verification:

- The success-criteria greps from `requirements.md`
- Recapture serve and bench output and diff it against the page
- `cd site && npm run build`
- Headless Chrome screenshots of the home page: light and dark at 1440px, plus mobile at 500px
