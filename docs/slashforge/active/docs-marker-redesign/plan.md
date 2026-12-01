# Docs site: Marker + Material You redesign — Plan

## Approach
`site/src/styles/site.css` has two halves. The first ~261 lines are the design system, and their
classes map 1:1 onto the handoff's `veilgate-mk.css`. The rest (line 262 on, "Site integration")
holds site-only rules: sticky chrome, the skip link, Shiki variables, the search modal, home extras,
the `.lad` ladder and the `.arch-*` diagrams.

Replace the first half with `veilgate-mk.css` verbatim, keeping its "B · Marker" section last within
it. Keep the second half and restyle it by the handoff's general rules. Then apply the handful of
markup changes the handoff lists (fonts, logo, status strip, margin notes, home highlight) and
retune the Shiki theme. `nav.ts`, the content, the plugins and the routes stay untouched.

## Tech stack
Astro 7 in `site/` (npm, not the pnpm workspace). Fonts come from Google Fonts: Martian Mono, Mona
Sans and Kalam.

## Global constraints
- Keep the information architecture (`src/nav.ts`) and all copy in `src/content/docs/**`.
- Copy the handoff token blocks (`.vg.light`, `.vg.dark`, `.vg {…}` mapping) exactly. The "B · Marker
  and margin notes" section stays last in the design-system half.
- The page total is `FLAT.length`, never a hardcoded 12. The version comes from `src/pkg.ts`.
- Garnet only means "data was touched here" (redact, placeholders, the current page, highlights,
  margin notes). No orange, green, blue, yellow or teal anywhere.
- Margin-note arrows are `aria-hidden`, and margin notes never carry required information.
- The focus ring is 3px `--md-primary` with a 2px offset. `prefers-reduced-motion` still stops the
  rail charge, the packet and the censor animations.
- Restart the dev server after editing `astro.config.mjs` or `src/shiki-datasheet.mjs`.

## Files
- **Modify** `site/src/styles/site.css`: the whole design. Part 1 becomes the contents of
  `veilgate-mk.css`. Part 2 (site integration) is kept, with fonts swapped and boxes, the modal,
  the ladder and the diagrams restyled to tonal graphite/garnet.
- **Modify** `site/src/components/Head.astro`: the Google Fonts `<link>` becomes Martian Mono, Mona
  Sans and Kalam.
- **Modify** `site/src/components/Header.astro`:
  - the marker logo SVG
  - the last `.vg-band` cell becomes `<span class="hand">MIT, Node {nodeFloor}+, made by a human</span>`
    (`nodeFloor` already exists in `pkg.ts`, so this renders "Node 22+")
  - the theme toggle moves inside `nav.top-links`, as in `TopBar.dc.html`
- **Modify** `site/public/favicon.svg`: the marker mark (`#252526` / `#ffdad8`, and `#e5e1e3` /
  `#832428` under `prefers-color-scheme: dark`).
- **Modify** `site/src/layouts/DocsLayout.astro`: the `.mk-note` "you are on stop
  {Number(stamp.no)} of {FLAT.length}" plus the `.mk-arrow` SVG under the right-column links. Align
  the spine, mini-map and pager markup with `Spine/MiniMap/DocFooter.dc.html` where they differ
  (e.g. `.sp-rail` in mini-map items).
- **Modify** `site/src/pages/index.astro`:
  - `<span class="hl">placeholders.</span>` in the hero H1
  - hero H1 inline metrics from `Main.dc.html` (54px, weight 600, -0.05em, no `font-stretch`,
    because Martian Mono is wide)
  - the Fig. 1 margin note and arrow
  - align other inline font/metric styles with `Main.dc.html`
- **Modify** `site/src/shiki-datasheet.mjs`: the dark code palette for both themes (the handoff
  Shiki table).
- **Modify** `site/CLAUDE.md`, `site/.claude/rules/docs-site.md`, `CLAUDE.md` (root) and
  `site/.claude/agents/docs-developer.md` if it describes the datasheet. They describe the new design.
- **Add** `site/design-handoff/marker-material-you/**` to git as the design reference. The
  superseded v4 files (`site/design-handoff/README.md`, `veilgate.css`, `pages/`) stay uncommitted.

## Risks & edge cases
- **Martian Mono is much wider than Hanken Grotesk.** Inline font sizes and widths in
  `index.astro` and the layouts may overflow at 900–1240px. Take the metrics from the `.dc.html`
  files and check narrow widths.
- **Inline styles in the `.astro` files may still reference old fonts or colours** (e.g.
  `color:var(--brand-text)`). The mapped token names keep working, but grep for literal font names
  and hex values.
- **`veilgate-mk.css` assumes some markup** (`.hand`, `.hl`, `.mk-note`, `.mk-arrow`, `.sp-rail` in
  the mini-map) that the Astro components don't emit yet. Diff each component against its `.dc.html`.
- **Shiki changes aren't hot-reloaded.** Verify from a fresh `npm run build`, not the dev server.
- **Dark-mode H1 underline** uses a separate data-URI SVG. Confirm the dark selector in
  `veilgate-mk.css` matches `html.vg.dark` (the token scope sits on `<html>`).
- **No browser** (the Chrome extension has been offline in earlier sessions). Fall back to
  structural checks of the built HTML and CSS, and say so.

## Test strategy
The site has no unit-test harness. Verification is check-first: run each check before the change,
confirm it FAILS, then implement and confirm it PASSES.
1. `npm run build` exits 0. The build output includes the Pagefind index.
2. `grep -rn "0f9488\|2dd4bf\|e0531b" src public` returns no matches.
3. `grep -rniE "Hanken|Archivo|Source Serif|IBM Plex" src` returns no matches.
4. The `.vg.light` / `.vg.dark` token blocks in `site.css` byte-match those in `veilgate-mk.css`
   (extracted with `sed`, then `diff`).
5. The built `dist/veilgate/guides/pipeline/index.html` contains `class="mk-note"` with
   `stop 3 of 14`, where 3 and 14 (`FLAT.length`) come from `nav.ts`. Every docs page's note matches its
   `Flow NN / FLAT.length` stamp.
6. The built home contains `class="hl"` and "Alice stays home". The header contains `class="hand"`.
   `favicon.svg` contains `#252526`.
7. Built docs pages still contain `.chip`, `.callout`, `.p`/`.ph` and `.code-head`. The plugins are
   unchanged, so this guards against regressions.
8. Visual pass in light and dark (home, a docs page, the search modal, a width under 900px) if the
   Chrome extension is available. Otherwise state that verification was structural only.
