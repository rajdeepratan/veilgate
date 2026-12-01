# Veilgate docs: design handoff, Marker + Material You (graphite + garnet)

**Status: current.** This folder supersedes the older handoff in `design-handoff/` (v4, infrastructure manual) and the datasheet design described in `src/styles/site.css`, `CLAUDE.md` and `.claude/rules/docs-site.md`.

Implement it in this Astro site. Keep the information architecture (`src/nav.ts`) and all copy in `src/content/docs/**`. Change styles, fonts, the Shiki theme, the logo and a few small pieces of markup.

**Direction:** Material You (Material Design 3) structure with the voice of "B · Marker and margin notes".
- Structure from Material You: tonal surfaces instead of borders and shadows, a navigation drawer with pill indicators, a pill search bar, filled and tonal pill buttons, 16 to 28px rounded containers, and 8% state layers on hover.
- Voice from B: a garnet highlighter on bold text, a hand-drawn underline under each page title, hand-circled section numbers, handwritten margin notes (Kalam), and a marker-stroke logo.
- Color rule: the page is graphite and neutral grey. **Garnet means "data was touched here"**: Redact, placeholders, the current page, highlights and margin notes. Do not use garnet for anything decorative.

## Files

| File | What it is | Implement in |
|---|---|---|
| `veilgate-mk.css` | All tokens and component styles. Class names match the current `site.css` | Replace the matching rules in `src/styles/site.css` (see "Merging the stylesheet") |
| `identity.png` | Rendered identity sheet, for visual reference | Reference |
| `pages/Brand.dc.html` | Identity: color roles, type, components, spine states, dark strip | Reference |
| `pages/Concept.dc.html` | The single-board concept the user approved | Reference for the feel |
| `pages/TopBar.dc.html` | Status strip + app bar: marker logo, pill search, links, version, theme toggle | `src/components/Header.astro` |
| `pages/Spine.dc.html` | Left navigation drawer: charged rail, garnet pill on the current page, package stubs | Sidebar in `src/layouts/DocsLayout.astro` (data from `nav.ts`) |
| `pages/MiniMap.dc.html` | Right "On this page" + the margin note "you are on stop N of 12" | `.shell-map` in `DocsLayout.astro` |
| `pages/DocFooter.dc.html` | Pager cards + footer line | `DocsLayout.astro` (`neighbours()`) |
| `pages/Main.dc.html` | Home page | `src/pages/index.astro` |
| `pages/Introduction.dc.html` to `pages/Roadmap.dc.html` | One per docs page, real content | `src/pages/[...slug].astro` + the rehype/remark plugins |

### Reading the `.dc.html` files

They are design-tool component files, not Astro. Use them as markup reference.
- `<x-dc>` wraps the markup. `<helmet>` holds the Google Fonts link and page-only CSS.
- Ignore `<script src="./support.js">` and the `<script type="text/x-dc">` runtime, except `renderVals()`, which shows the data a component uses.
- `{{name}}` is a value from `renderVals()` or props. `<sc-for>` loops, `<sc-if>` branches.
- `<dc-import name="Spine" active="pipeline">` mounts `Spine.dc.html` with props. In Astro these are the existing components and layouts.
- Links like `/Install.dc.html` map to the real routes (`/veilgate/guides/installation`, and so on).
- Open `pages/Brand.dc.html` directly in a browser to see the system; it only needs `veilgate-mk.css` next to it.

## Fonts

Replace the Google Fonts link in `src/components/Head.astro` with:

```
https://fonts.googleapis.com/css2?family=Martian+Mono:wght@400;500;600;700&family=Mona+Sans:wght@400;500;600;700;800&family=Kalam:wght@400;700&display=swap
```

| Role | Font |
|---|---|
| Display, headings, labels, numbering, code | Martian Mono (600 for headings, letter-spacing -0.05em) |
| Body and UI | Mona Sans |
| Margin notes and callout headings only | Kalam |

Remove every reference to Hanken Grotesk, Archivo, Source Serif 4 and IBM Plex Mono from `site.css`.

## Tokens

Material color roles live on `.vg.light` / `.vg.dark`, and the existing token names (`--bg`, `--text`, `--brand`, `--bar`, and so on) are mapped onto them in `.vg { ... }`, so existing rules keep working. Copy both blocks from `veilgate-mk.css` exactly.

| Role | Light | Dark | Used for |
|---|---|---|---|
| `--md-primary` | `#252526` | `#e5e1e3` | Filled buttons, charged rail, passed nodes |
| `--mk-garnet` | `#a33b3d` | `#ffb3b0` | Redact, margin-note ink, current node, list dashes |
| `--mk-garnet-c` | `#ffdad8` | `#832428` | Highlighter, current-page pill, tip callout |
| `--mk-on-garnet-c` | `#410008` | `#ffdad8` | Text on the garnet container |
| `--md-secondary-container` | `#e5e1e2` | `#3a393b` | Tonal buttons |
| `--md-surface` | `#fcf8fa` | `#141315` | Page |
| `--md-surface-low` | `#f6f2f4` | `#1c1b1d` | App bar, panels |
| `--md-surface-container` | `#f1edef` | `#201f21` | Navigation drawer, pager cards, table heads |
| `--md-surface-high` | `#ebe7e9` | `#2a2a2b` | Search, inline code, note callout |
| `--md-on-surface` | `#1c1b1d` | `#e5e1e3` | Text, Block chip |
| `--md-on-surface-variant` | `#47464a` | `#c8c5ca` | Muted text, Allow chip |
| `--md-outline-variant` | `#c8c5ca` | `#47464a` | Hairlines, dashed rules |
| `--md-inverse-surface` | `#313032` | `#0b0a0c` | Code blocks (dark in both modes) |
| `--md-inverse-primary` | `#ffb3b0` | `#ffb3b0` | Placeholders inside code |

Body background: `#fcf8fa` light, `#141315` dark. There is no orange, green, blue or yellow anywhere in this design.

## Merging the stylesheet

`veilgate-mk.css` covers these classes, which match `site.css` one to one: `vg-band`, `vg-top`, `shell*`, `spine*`, `sp-*`, `mm-*`, `stamp`, `prose` (h1, h2 counter, h3, ul, code), `lede`, `pkgline`, `tag`, `fig`, `code`, `code-head`, `tbl`, `callout`, `chip`, `btn`, `pager`, `pg`, `foot`, `wire`, `packet`, `blk*`, `stagelit`, `censor`, `listing`, `t-*`, `sec-h`, `label`, `mono`, `display`, `ui`.

The section at the end, "B · Marker and margin notes", holds the overrides that give the marker voice. Keep it last so it wins.

`site.css` also has classes this handoff does not restyle one by one: `.arch-*` (architecture diagrams), `.lad` (pipeline ladder), `.modal*` and `.hit` (search), `.skip-link`, `.sr-only`, `.spine-toggle*`, `.topbar`, `.kbd`, `.hero-aside`, `.schem`, `.feat`, `.lamp`, `.pin`. **Keep them** and restyle them with the same rules:
- Boxes become tonal containers (`--md-surface-container` or `-high`) with 16px radius, no 1px black borders and no shadows.
- Labels use Martian Mono, body text uses Mona Sans.
- The highlighted path or active stage uses `--mk-garnet`, everything else graphite or neutral.
- The search modal is a 28px-radius dialog on `--md-surface-low`, with a pill input on `--md-surface-high`, and the current result on `--mk-garnet-c`. A dialog is the one place a shadow is allowed.

## Component rules

- **Status chips** (`rehype-policy-chips`, `.chip`). These replace the green/amber/blue/red colors.

  | Chip | Style |
  |---|---|
  | `.allow` | Outlined pill in `--md-on-surface-variant` |
  | `.redact` | Garnet fill |
  | `.reroute` | Dashed `--md-on-surface` outline |
  | `.block` | Solid `--md-on-surface` |

  No colored dot. The `--allow/--redact/--reroute/--block` tokens are updated to match, so `.t-*` text colors follow.
- **Callouts** (`remark-callouts`):

  | Callout | Style |
  |---|---|
  | `.tip` | Garnet container, sticky-note corner `20px 20px 20px 6px`, Kalam heading |
  | `.note` | Neutral `--md-surface-high` |
  | `.caution` | 2px garnet outline on a transparent background |

  Keep `.ch` as the heading element.
- **Bold text** in prose (`.prose strong`) gets the garnet highlighter swipe. `.hl` is the same effect for authored HTML.
- **Page title** (`.prose h1`) gets the hand-drawn garnet underline (a data-URI SVG background; a separate one for dark mode is in the CSS).
- **Section numbers** (`.prose h2::before`, `.sec-h .n`) are hand-circled: a transparent pill with a 2px on-surface border and radius `50% 46% 52% 48%`. The H2 rule above the heading is dashed.
- **Lists** use a short rotated garnet dash instead of a dot.
- **Placeholders** (`rehype-placeholders`): `.ph` in prose is a graphite bar with light text. `.p` inside code is `--md-inverse-primary` with `#410008` text.
- **Stamp**: the first cell is solid graphite, the rest are outlined.
- **Spine**: the rail charges graphite. The current page is a garnet-container pill with a garnet node and a 4px garnet-container halo. Passed nodes are graphite.

## Markup changes

1. **Logo.** Replace the shield in `Header.astro` and `public/favicon.svg` with the marker mark. Header version, using `currentColor`:
   ```html
   <svg viewBox="0 0 44 30" width="40" height="27" aria-hidden="true"><rect x="2" y="3" width="40" height="24" rx="9" fill="currentColor"/><path d="M10 15 Q21 12 34 15" fill="none" stroke="var(--mk-garnet-c)" stroke-width="3.5" stroke-linecap="round"/></svg>
   ```
   The favicon uses the same shapes with `#252526` and `#ffdad8`. In dark mode, via `prefers-color-scheme`, use `#e5e1e3` and `#832428`.
2. **Status strip.** The last cell of `.vg-band` becomes `<span class="hand">MIT, Node 22+, made by a human</span>`.
3. **Margin note in the right column.** Add this under the "On this page" links in `DocsLayout.astro`, using `FLAT.length` (never hardcode 12):
   ```astro
   <span class="mk-note">you are on stop {Number(stamp.no)} of {FLAT.length}</span>
   <svg class="mk-arrow" width="70" height="34" viewBox="0 0 90 40" aria-hidden="true"><path d="M86 6 Q50 4 30 22 Q20 30 6 32" fill="none" stroke="var(--mk-ink)" stroke-width="2.5" stroke-linecap="round"/><path d="M14 25 L5 32 L15 37" fill="none" stroke="var(--mk-ink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
   ```
4. **Home page** (`index.astro`):
   - Wrap "placeholders." in the hero heading with `<span class="hl">`.
   - Add the margin note "never leaves your server. Alice stays home." with the curved arrow under Fig. 1 (see `pages/Main.dc.html`).
   - Change `.feat li::before` to the garnet dash.

Margin notes are decoration. Keep them `aria-hidden` on the arrows, keep the text real, and do not put required information only in a margin note.

## Code highlighting

Update `src/shiki-datasheet.mjs`. Code blocks are dark in both modes, so both themes use the dark palette:

| Token | Color | Style |
|---|---|---|
| Foreground, variables, punctuation | `#f3eff1` (dark mode `#e5e1e3`) | |
| Keywords, storage | `#ffb3b0` | bold |
| Function names | `#ffffff` | bold |
| Strings | `#d6d2d5` | |
| Numbers, constants | `#ffdad8` | |
| Comments | `#8f8c90` | italic |
| Background | `#313032` light, `#0b0a0c` dark | |

Restart the dev server after editing the Shiki file or `astro.config.mjs`; they are not hot-reloaded.

## Accessibility

- All text pairs above meet WCAG AA.
- Garnet `#a33b3d` on `#fcf8fa` is 6.1:1; garnet on the garnet container is 5.0:1.
- Text on the garnet container uses `--mk-on-garnet-c` (13.3:1).
- Focus ring: 3px `--md-primary`, 2px offset.
- Keep `prefers-reduced-motion` handling (the rail charge, packet and censor animations stop).
- The tip callout is rotated by -0.35deg. Remove the rotation if it causes text blur on your target browsers.

## After implementing

1. Update `CLAUDE.md` (Tech Stack: fonts, styling description) and `.claude/rules/docs-site.md` ("Design system" and "Code colours") to describe this design instead of the datasheet.
2. Run `npm run build` and check every route in light and dark: home, the 12 docs pages, search modal, mobile spine toggle (under 900px).
3. Confirm there are no leftover teal (`#0f9488`, `#2dd4bf`) or orange (`#e0531b`) values: `grep -rn "0f9488\|2dd4bf\|e0531b" src public`.
