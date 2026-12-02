# Docs site: humanize the copy — Requirements

## Goal

Make the docs site read like a person wrote it: fewer clever closers, honest captions, and one
piece of real, slightly messy evidence from running the library.

## Problem

The Marker + Material You layout is fine. The copy gives it away: nearly every home-page section
ends on a crafted punchline, the header says "made by a human", the closing joke is followed by
a caption that explains it, and "Fig." labels sit on things a real data sheet would not number
(a hero illustration, terminal output). The two "as logged by `pnpm serve`" traces are also
staged: running `examples/serve.mjs` prints something different. Nothing on the site shows
the library actually being run, or what it can't do yet.

## Behaviour

A visitor to the home page and docs pages sees:

1. **Header** (`Header.astro`): the handwritten strip reads `MIT, Node {nodeFloor}`. The text
   "made by a human" is gone.
2. **Punchlines cut** (home page, `index.astro`). Cut:
   - "Alice stays home." from the hero's handwritten note. The note keeps "never leaves your server."
   - "The name and SSN never cross the boundary." from the hero caption
   - "The marker runs left to right; each stage lamp lights as it passes." from the signal-path caption
   - "; the cloud only saw placeholders" from the re-hydrate line
   - the caption under the closing quote ("Even the accident got redacted. …"), deleted outright

   Kept as they are: the hero `placeholders.` highlight, the closing
   `[REDACTED_ACCIDENT]` quote, and the per-page "you are on stop N of 14" note. The stop note is
   wayfinding, not a punchline.
3. **Fig. labels**: only drawings a data sheet would number carry a "Fig." label.
   - The home signal-path schematic becomes **Fig. 1**.
   - `pipeline.md` keeps **Fig. 3.1**, its stage diagram.
   - The hero caption loses "Fig. 1" and becomes a plain caption.
   - The two terminal captures carry no Fig. label.
4. **Section 3 shows real runs**, retitled from "Two outcomes, as logged by pnpm serve". The two
   listings are:
   - **Left, `pnpm serve` (real):** the verbatim server log line and a trimmed copy of the real
     HTTP response for `curl -sX POST … -d '"email Alice Johnson, ssn 123-45-6789"'`. In mock
     mode the regex catches the SSN, then Jev's mock redacts the whole span, so the cloud
     receives only `[REDACTED_PII_1]`. The listing shows that as it is.
   - **Right, `veilgate bench` (real):** the actual output of
     `veilgate bench apps/cli/fixtures/sample.jsonl` for the four presets: precision, recall, f1
     and p50/p95 latency. `soc2-secrets` gets recall 0.80. A plain caption says this is 8 rows
     in mock mode with no network, so the 1.00 scores show the wiring works and say nothing about
     real-world accuracy.
5. **Known limitations**: a short, plainly worded list on the home page, near the specifications:
   - the built-in live Jev adapter is not verified end to end against the real API
   - the presets are tunable starting points, not certified for GDPR, HIPAA or SOC 2
   - mock mode redacts a flagged span whole, not just the sensitive words
   - streaming responses are blocked, not redacted
   - the vault is in-memory and per call
   - the bench fixture is 8 rows

   Each item must be true of the current code and docs. Drop any item that isn't confirmed while
   writing it.

## Constraints & out of scope

- Site only (`site/`). The README, `docs/assets/*.svg`, `og.png` and the portfolio entry are
  out of scope, even where they repeat "Alice stays home" or "only placeholders leave".
- No layout or design-token changes. This is copy, captions and two listing contents, styled
  with the existing `.listing`, `.fig`, `.feat` and `.hand` classes.
- Every number and log line on the page comes from a command actually run on this commit. No
  rounding up, no invented stage lines.
- No library code changes.
- The docs pages' technical prose is not rewritten. It has no punchline pattern.

## Success criteria

- `grep -rn "made by a human" site/src` returns nothing.
- `grep -rn "Alice stays home\|Even the accident\|lamp lights\|only saw placeholders\|never cross the boundary" site/src` returns nothing.
- `grep -rn "Fig\." site/src` returns exactly two hits: the home signal path (`Fig. 1`) and `pipeline.md` (`Fig. 3.1`).
- The `[REDACTED_ACCIDENT]` quote is still on the home page, with no caption under it.
- The home page's bench listing matches `node apps/cli/dist/bin.js bench apps/cli/fixtures/sample.jsonl --policy <p>` output for all four presets (latency values may differ run to run; the scores must match exactly).
- The serve listing matches what `examples/serve.mjs` logs and returns for the Alice payload.
- A known-limitations list renders on the home page, and every item traces to code or existing docs.
- `cd site && npm run build` passes. Light and dark screenshots of the home page show no layout regressions at desktop and mobile width.
