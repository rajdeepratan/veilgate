# Docs site: Marker + Material You redesign — Tasks

All commands run from `site/` unless noted. `H=design-handoff/marker-material-you`.

## Task 1: Stylesheet, fonts and code theme
Files: modify `src/styles/site.css`, `src/components/Head.astro`, `src/shiki-datasheet.mjs`
Consumes: `$H/veilgate-mk.css` (handoff)
Produces: the classes `.hand`, `.hl`, `.mk-note`, `.mk-arrow` and the tokens `--mk-garnet`,
`--mk-garnet-c`, `--mk-ink`, `--md-*`, all of which Task 2's markup uses

- [x] Step 1: write the checks and run them; confirm they FAIL:
  ```bash
  grep -rn "0f9488\|2dd4bf\|e0531b" src public            # expect matches (teal today)
  grep -rniE "Hanken|Archivo|Source Serif|IBM Plex" src     # expect matches
  diff <(sed -n '/^\.vg\.light/,/^}/p' $H/veilgate-mk.css) <(sed -n '/^\.vg\.light/,/^}/p' src/styles/site.css)  # expect a diff
  ```
- [x] Step 2: in `site.css`, replace everything above the "Site integration" banner (line ~262) with
  the full contents of `$H/veilgate-mk.css`, so the "B · Marker" section ends the design half.
- [x] Step 3: restyle the site-integration half:
  - fonts: `"Hanken Grotesk"` becomes `"Mona Sans"`, and `"IBM Plex Mono"` becomes `"Martian Mono"`
  - search modal: a 28px-radius panel on `--md-surface-low` with a shadow; a pill input row on
    `--md-surface-high`; `.hit[aria-selected=true]` on `--mk-garnet-c`; no black 1px borders
  - `.lad`, `.arch-*`, `.feat`, `.lamp`, `.pin`, `.hero-aside`: tonal 16px containers, garnet only on
    the active path or stage; `.feat li::before` becomes the garnet dash
  - remove any hex value left over from the old palette
- [x] Step 4: `Head.astro`: change the font `<link>` href to
  `https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400;500;600;700&family=Mona+Sans:wght@400;500;600;700;800&family=Kalam:wght@400;700&display=swap`.
- [x] Step 5: `shiki-datasheet.mjs`: update the header comment and give `SCOPES` a fn colour:
  - keywords use `c.kw` with `#ffb3b0` (bold)
  - functions use `#ffffff` (bold)
  - strings `#d6d2d5`, numbers `#ffdad8`, comments `#8f8c90` (italic)
  - foreground `#f3eff1` (light theme) / `#e5e1e3` (dark theme)
  - background `#313032` (light) / `#0b0a0c` (dark)
- [x] Step 6: rerun the Step 1 checks and confirm they PASS: no matches, and an empty diff for both
  `.vg.light` and `.vg.dark`. Run `npm run build` and confirm exit 0.
- [x] Step 7: commit `feat(site): Marker + Material You stylesheet, fonts and code theme`.

## Task 2: Markup: logo, status strip, margin notes, home highlight
Files: modify `src/components/Header.astro`, `public/favicon.svg`, `src/layouts/DocsLayout.astro`,
`src/pages/index.astro`
Consumes: Task 1 classes and tokens; `FLAT`, `stampOf()` from `src/nav.ts`; `version` and
`nodeFloor` from `src/pkg.ts`
Produces: built HTML that carries the margin notes and the marker logo

- [x] Step 1: write the checks against a fresh build and confirm they FAIL:
  ```bash
  npm run build
  grep -o 'class="mk-note"[^<]*' dist/veilgate/guides/pipeline/index.html   # expect nothing
  grep -c 'class="hl"' dist/veilgate/index.html                              # expect 0
  grep -c 'Alice stays home' dist/veilgate/index.html                        # expect 0
  grep -c '#252526' public/favicon.svg                                       # expect 0
  ```
- [x] Step 2: `Header.astro`:
  - replace the shield `<svg>` with
    `<svg viewBox="0 0 44 30" width="40" height="27" aria-hidden="true"><rect x="2" y="3" width="40" height="24" rx="9" fill="currentColor"/><path d="M10 15 Q21 12 34 15" fill="none" stroke="var(--mk-garnet-c)" stroke-width="3.5" stroke-linecap="round"/></svg>`
  - change the last band span to `<span class="hand">MIT, Node {nodeFloor}+, made by a human</span>`
  - move the theme-toggle button inside `<nav class="top-links">` after `.ver`
- [x] Step 3: `public/favicon.svg`: use the same rect and path at viewBox `0 0 44 30`, with classes
  for fills. Light: rect `#252526`, stroke `#ffdad8`. Under
  `@media (prefers-color-scheme:dark)`: rect `#e5e1e3`, stroke `#832428`.
- [x] Step 4: `DocsLayout.astro`, inside `.shell-map > nav` after the top/edit links, add:
  ```astro
  <span class="mk-note">you are on stop {Number(stamp.no)} of {FLAT.length}</span>
  <svg class="mk-arrow" width="70" height="34" viewBox="0 0 90 40" aria-hidden="true"><path d="M86 6 Q50 4 30 22 Q20 30 6 32" fill="none" stroke="var(--mk-ink)" stroke-width="2.5" stroke-linecap="round"/><path d="M14 25 L5 32 L15 37" fill="none" stroke="var(--mk-ink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
  ```
  Then diff the spine, mini-map and pager markup against `$H/pages/Spine|MiniMap|DocFooter.dc.html`
  and add any wrapper or class the CSS needs (e.g. `<span class="sp-rail"><span class="sp-charge">`
  in `.mm-item`).
- [x] Step 5: `index.astro`:
  - hero H1 becomes `The model only ever sees <span class="hl">placeholders.</span>`, with
    `style="font-size:54px;line-height:1.04;font-weight:600;margin:0 0 26px;letter-spacing:-0.05em;text-wrap:balance"`
  - after the Fig. 1 `<p class="fig">`, add the margin-note block from `$H/pages/Main.dc.html` line 72
    (the arrow SVG is `aria-hidden`; the text is `<span class="hand">never leaves your server. Alice stays home.</span>`)
  - align the remaining inline font sizes and metrics with `Main.dc.html`
  - drop `font-stretch`
- [x] Step 6: rebuild and rerun the Step 1 checks; confirm they PASS. Also run
  `for f in dist/veilgate/{guides,packages,reference}/*/index.html; do grep -o 'stop [0-9]* of [0-9]*' "$f"; grep -o 'Flow <b>[0-9]*</b> / [0-9]*' "$f"; done`
  and confirm every page's stop number equals its Flow number, and every total equals `FLAT.length`.
- [x] Step 7: confirm the plugin outputs survived:
  `grep -l 'class="chip' dist/veilgate/**/index.html`, plus `callout`, `class="p"`, `code-head`.
  Each should be present.
- [x] Step 8: commit `feat(site): marker logo, margin notes and home highlight`.

## Task 3: Design docs + handoff reference
Files: modify `site/CLAUDE.md`, `site/.claude/rules/docs-site.md`, `CLAUDE.md`,
`site/.claude/agents/docs-developer.md`; add `site/design-handoff/marker-material-you/`
Consumes: Tasks 1–2 (the shipped design)
Produces: docs that describe the current design

- [x] Step 1: check and confirm it FAILS:
  `grep -rniE "datasheet|Archivo|Source Serif|IBM Plex|orange|warm paper" site/CLAUDE.md site/.claude CLAUDE.md`
  should return matches.
- [x] Step 2: rewrite the stale lines:
  - Tech Stack fonts: Martian Mono, Mona Sans, Kalam
  - styling: "Marker + Material You, graphite + garnet"
  - in `docs-site.md`, "Design system": tonal surfaces, garnet means "data touched", the marker
    voice, `design-handoff/marker-material-you/` is the reference
  - "Code colours": code blocks are dark in both modes, using the handoff palette
  - keep the `shiki-datasheet.mjs` filename (it isn't renamed)
- [x] Step 3: rerun the check. Only intentional mentions should remain (the file name
  `shiki-datasheet.mjs`).
- [x] Step 4: from the repo root, `git add site/design-handoff/marker-material-you`. Confirm with
  `git status --short site/design-handoff` that `README.md`, `veilgate.css` and `pages/` stay
  untracked.
- [x] Step 5: commit `docs(site): describe the Marker + Material You design; add handoff reference`.

## Task 4: Visual pass
- [ ] Step 1: `npm run dev`. If the Chrome extension is available, check home, `guides/pipeline`,
  `reference/policy-model`, the search modal (⌘K) and a viewport under 900px, in light and dark.
- [ ] Step 2: fix any overflow or contrast issues in `site.css` only, rebuild, and commit
  `fix(site): marker redesign visual polish` if anything changed. If no browser is available,
  record "structural verification only" for the PR body.
