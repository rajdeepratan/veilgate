# Docs site: Marker + Material You redesign — Requirements

## Goal
Restyle the Veilgate docs site (`site/`) to the "Marker + Material You (graphite + garnet)" design
delivered in `site/design-handoff/marker-material-you/`, keeping the information architecture and
all page copy unchanged.

## Problem
The site currently ships the datasheet layout reskinned with Hanken Grotesk and a teal accent (open
PR #25). The user commissioned and approved a new design that replaces it: Material You structure
(tonal surfaces, a navigation drawer with pill indicators, rounded containers) in a "marker and
margin notes" voice. Its colour rule is that the page stays graphite and neutral grey, and garnet
marks only the places where data was touched. That design exists only as a handoff folder and is
not on the site yet.

## Behaviour
Once shipped, every route (home, every docs page in `FLAT` (14 today), the search modal, the mobile spine toggle)
renders in the new design, in both light and dark:
- **Type:** Martian Mono for display, headings, labels, numbering and code; Mona Sans for body and
  UI; Kalam for margin notes and callout headings only. All loaded from one Google Fonts link.
- **Tokens:** the Material colour roles from `veilgate-mk.css` sit on `.vg.light` / `.vg.dark`, and
  the existing token names (`--bg`, `--text`, `--brand`, …) are mapped onto them.
- **Components** follow the handoff's component rules:
  - chips: outlined allow, garnet redact, dashed reroute, solid block
  - callouts: garnet sticky-note tip, neutral note, garnet-outline caution
  - garnet highlighter on bold prose, a hand-drawn underline on the H1, hand-circled H2 numbers,
    garnet dash bullets
  - placeholders: a graphite bar in prose, inverse-primary inside code
  - the stamp: first cell solid, the rest outlined
  - the spine: a graphite charge, with a garnet-container pill and halo on the current page
- **Classes the handoff doesn't restyle** stay and are restyled by its general rules: `.arch-*`,
  `.lad`, the search modal, the skip link, the spine toggle, `.hero-aside`, `.schem`, `.feat`,
  `.lamp` and `.pin`. Boxes become 16px tonal containers. The search modal is a 28px dialog, the one
  place a shadow is allowed.
- **Code blocks** are dark in both modes, using the handoff's Shiki palette (in
  `src/shiki-datasheet.mjs`).
- **Markup changes:**
  - the marker logo in the header and `public/favicon.svg` (with a dark variant via
    `prefers-color-scheme`)
  - "MIT, Node 22+, made by a human" in the status strip, in the handwriting font
  - a margin note "you are on stop N of {FLAT.length}" plus an arrow in the right column
  - on the home page: the `.hl` "placeholders." highlight and the Fig. 1 margin note, "never leaves
    your server. Alice stays home."
- **Design docs:** `site/CLAUDE.md`, `site/.claude/rules/docs-site.md` and the root `CLAUDE.md`
  tech-stack row describe this design instead of the datasheet.

## Constraints & out of scope
- No change to `src/nav.ts`, `src/content/docs/**` copy, routes, the base path, Pagefind search
  behaviour or the remark/rehype plugin outputs. The classes they emit already match the handoff.
- Faithful to the handoff: copy its token blocks exactly. Its "B · Marker" override section stays
  last in the stylesheet.
- The page total comes from `FLAT.length`, never a hardcoded 12. The version comes from `src/pkg.ts`.
- Accessibility:
  - margin-note arrows are `aria-hidden`, and margin notes never carry required information
  - focus ring is 3px `--md-primary` with a 2px offset
  - `prefers-reduced-motion` still stops the rail charge, the packet and the censor animations
- Garnet is reserved for "data touched" meanings (redact, placeholders, the current page,
  highlights, margin notes). It is never decorative.
- PR #25 (teal refresh) is superseded. Close it unmerged and do this work on a fresh branch off `main`.
- The handoff's `marker-material-you/` folder is committed as the design reference. The superseded
  v4 files in `site/design-handoff/` (root `README.md`, `veilgate.css`, `pages/`) are not committed.
- Out of scope: new pages, content rewrites, changes to the library packages, the open TODO items.

## Success criteria
- `cd site && npm run build` succeeds, and every route renders in light and dark.
- `grep -rn "0f9488\|2dd4bf\|e0531b" site/src site/public` returns nothing.
- No references to Hanken Grotesk, Archivo, Source Serif 4 or IBM Plex Mono remain in `site/src`.
- `site.css` contains the handoff token blocks verbatim. The marker override section is last in the
  design-system part.
- The right-column margin note shows the correct stop number computed from `FLAT.length` on every
  docs page.
- The built HTML of a docs page contains `.chip` elements, `.callout.tip|note|caution`, and `.p`/`.ph`
  placeholders, styled per the handoff tables (checked visually where a browser is available,
  otherwise structurally).
- `site/CLAUDE.md`, `site/.claude/rules/docs-site.md` and the root `CLAUDE.md` no longer describe
  the datasheet, orange/teal or the old fonts.
