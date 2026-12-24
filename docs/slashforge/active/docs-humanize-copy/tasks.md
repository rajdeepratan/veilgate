# Docs site: humanize the copy — Tasks

## Task 1: Trim copy and Fig. labels
Files: modify `site/src/components/Header.astro:18` and `site/src/pages/index.astro` (hero note, hero caption, signal-path caption, re-hydrate line, closing caption)
Produces: home page with `Fig. 1` on the signal path only

- [x] Step 1: run `grep -rn "made by a human\|Alice stays home\|Even the accident\|lamp lights\|only saw placeholders\|never cross the boundary" site/src` and confirm 6 hits (the failing check)
- [x] Step 2: apply the edits listed in plan.md → Files
- [x] Step 3: re-run the grep → 0 hits; `grep -rn "Fig\." site/src` → exactly 2 hits (index signal path, pipeline.md)

## Task 2: Real runs in section 3
Files: modify `site/src/pages/index.astro` section 3
Consumes: built CLI `apps/cli/dist/bin.js`, `examples/serve.mjs`

- [x] Step 1: `pnpm -r build`; capture `node apps/cli/dist/bin.js bench apps/cli/fixtures/sample.jsonl --policy <p>` for balanced, gdpr-strict, hipaa-safe-harbor, soc2-secrets
- [x] Step 2: start `PORT=8799 node examples/serve.mjs`; run the Alice curl; capture the response and log line; stop the server
- [x] Step 3: check the soc2 caption claim. Finding: the preset *does* have a `direct_pii` rule; the missed row is "the VP of Sales who moved to Austin" (contextual quasi-identifier, no soc2 rule). Caption written to say that.
- [x] Step 4: replace both listings and their captions with the captures; retitle the section `Two real runs, mock mode`
- [x] Step 5: diff the page's numbers against the captures; the scores must match exactly

## Task 3: Known limitations
Files: modify `site/src/pages/index.astro` specifications column

- [x] Step 1: add `<p class="label">Known limitations</p><ul class="feat">…6 items…</ul>` after the specs footnote
- [x] Step 2: trace each item to its source:
  - changelog.md:38 (live adapter unverified)
  - constitution §9 (presets uncertified)
  - the redact capture (mock redacts whole spans)
  - vercel.md:36 (streams refused)
  - redact.ts:35 (vault in-memory, per call)
  - `wc -l` on sample.jsonl (8 rows)

## Task 4: Verify
- [x] Step 1: `cd site && npm run build`, exit 0
- [x] Step 2: headless Chrome screenshots of the home page: light and dark at 1440px, plus mobile at 500px; no overflow or regressions
- [x] Step 3: commit `feat(site): humanize home copy, show real runs and known limits`
