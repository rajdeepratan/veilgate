---
name: docs-site
description: Conventions for the Astro documentation site (site/) — the Marker + Material You design system, nav, and markdown pipeline
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

`site/` is an **Astro 7** docs site (NOT a pnpm-workspace member). It renders the markdown in
`src/content/docs/**` through a bespoke "Marker + Material You" design (graphite + garnet). Content wording lives in the markdown;
layout/plugins/styles are the design.

## Design system — one stylesheet

- The design reference is `site/design-handoff/marker-material-you/` (README = the rules; `veilgate-mk.css`
  = the canonical tokens/components; `pages/*.dc.html` = markup mocks). Material You structure (tonal
  surfaces instead of borders/shadows, pill indicators, 16–28px rounded containers, 8% state layers)
  in a "marker and margin notes" voice (garnet highlighter on bold, hand-drawn H1 underline,
  hand-circled section numbers, Kalam margin notes).
- **Colour rule:** the page is graphite + neutral grey. **Garnet means "data was touched here"**
  (redact, placeholders, the current page, highlights, margin notes) — never decorative.
- `src/styles/site.css` is the whole design, in two halves: the design system (copied from
  `veilgate-mk.css`, its "B · Marker" overrides last) then "Site integration" (sticky chrome, search
  dialog, mobile spine toggle, Shiki vars, home extras, `.lad`, `.arch-*`). Material roles
  (`--md-*`, `--mk-*`) live on `.vg.light`/`.vg.dark`; the older names (`--bg`, `--text`, `--brand`…)
  are mapped onto them in `.vg {…}`. It covers the spine nav, prose, code, tables, callouts, policy
  chips, the home schematic and the architecture diagrams, and is the single, canonical source of
  the design on the live site.
- **Theme lives on `<html class="vg light|dark">`** (not `data-theme`). The no-flash script in
  `Head.astro` sets it; the toggle swaps the class. All colours are tokens on `.vg.light`/`.vg.dark`.
- Fonts: **Martian Mono** (display, headings, labels, numbering, code), **Mona Sans** (body + UI),
  **Kalam** (margin notes and callout headings only), via one Google Fonts `<link>` in `Head.astro`.

## Navigation + page metadata — `src/nav.ts`

- `nav.ts` is the single source of reading order. It drives the spine, pager, the per-page stamp,
  and the flow numbering. **Add a page here** with its group, `note` (3rd stamp cell), and for
  packages a `tests` count. `buildSpine()` / `stampOf()` / `neighbours()` derive everything.
- The page total is `FLAT.length` (dynamic — never hardcode "12"/"13").

## Markdown pipeline (astro.config.mjs + src/plugins/)

- **Code frames** (`rehype-code-frame`) → `.code > .code-head (filename + COPY) + pre`. Label a fence
  with a filename via `` ```ts title="first.ts" `` (a Shiki `pre` transformer reads it); untitled
  shells show "terminal", else the language name. Never the bare `ts`/`bash`.
- **Code colours** come from the custom Shiki theme in `src/shiki-datasheet.mjs`. Code blocks are dark
  in both modes (inverse surface): bold garnet-light keywords, bold white functions, pale-grey
  strings, garnet-container numbers, muted italic comments — NOT a github-* theme.
- **Callouts**: `:::tip[Label]` / `:::note` / `:::caution` → `.callout.{tip,note,caution}` + `.ch`.
- **Tables** → `.tbl`; a cell that is exactly `ALLOW`/`REDACT_AND_FORWARD`/`REROUTE_LOCAL`/`BLOCK`
  becomes a policy `.chip` (`rehype-policy-chips`).
- **Placeholders**: `[REDACTED_*]` text is wrapped by `rehype-placeholders` as `.p`. Inside code
  blocks it is a garnet-light pill; inside inline code in prose it is the graphite bar
  (`.prose :not(pre) > code .p`, same look as `.ph`).
- Raw HTML in markdown passes through — the architecture diagrams (`.arch-*`) and the pipeline
  ladder (`.lad`) are authored as raw HTML blocks styled by `site.css`.

## Gotchas

- **`astro.config.mjs` and the remark/rehype plugins are not hot-reloaded** — after changing them,
  **restart the dev server** (`src/` CSS/components do hot-reload).
- Base path is `/veilgate` (env-overridable `DOCS_BASE_PATH`); the build nests `dist/<base>/`.
- `<title>` is a short name; keep it stable. Use the `add-docs-page` skill to add a page.
