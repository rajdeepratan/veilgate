---
name: docs-site
description: Conventions for the Astro documentation site (site/) — the datasheet design system, nav, and markdown pipeline
generated_by: slashforge@5.3.1
generated_at: 2026-11-28T19:29:14Z
---

`site/` is an **Astro 7** docs site (NOT a pnpm-workspace member). It renders the markdown in
`src/content/docs/**` through a bespoke "datasheet" design. Content wording lives in the markdown;
layout/plugins/styles are the design.

## Design system — one stylesheet

- `src/styles/site.css` is the whole design: warm paper + signal-orange brand, square 2px corners,
  the spine nav, prose, code, tables, callouts, policy chips, the home schematic, architecture
  diagrams. It is the single, canonical source of the design.
- **Theme lives on `<html class="vg light|dark">`** (not `data-theme`). The no-flash script in
  `Head.astro` sets it; the toggle swaps the class. All colours are tokens on `.vg.light`/`.vg.dark`.
- Fonts: **Archivo** (display, variable width), **Source Serif 4** (body), **IBM Plex Mono**
  (structure/code) via one Google Fonts `<link>` in `Head.astro`.

## Navigation + page metadata — `src/nav.ts`

- `nav.ts` is the single source of reading order. It drives the spine, pager, the per-page stamp,
  and the flow numbering. **Add a page here** with its group, `note` (3rd stamp cell), and for
  packages a `tests` count. `buildSpine()` / `stampOf()` / `neighbours()` derive everything.
- The page total is `FLAT.length` (dynamic — never hardcode "12"/"13").

## Markdown pipeline (astro.config.mjs + src/plugins/)

- **Code frames** (`rehype-code-frame`) → `.code > .code-head (filename + COPY) + pre`. Label a fence
  with a filename via `` ```ts title="first.ts" `` (a Shiki `pre` transformer reads it); untitled
  shells show "terminal", else the language name. Never the bare `ts`/`bash`.
- **Code colours** come from the custom Shiki theme in `src/shiki-datasheet.mjs` (bold-ink keywords,
  brown strings, orange numbers, muted comments) — NOT a github-* theme.
- **Callouts**: `:::tip[Label]` / `:::note` / `:::caution` → `.callout.{tip,note,caution}` + `.ch`.
- **Tables** → `.tbl`; a cell that is exactly `ALLOW`/`REDACT_AND_FORWARD`/`REROUTE_LOCAL`/`BLOCK`
  becomes a policy `.chip` (`rehype-policy-chips`).
- **Placeholders**: `[REDACTED_*]` text is wrapped as the ink bar (`rehype-placeholders`, `.p`/`.ph`).
- Raw HTML in markdown passes through — the architecture diagrams (`.arch-*`) and the pipeline
  ladder (`.lad`) are authored as raw HTML blocks styled by `site.css`.

## Gotchas

- **`astro.config.mjs` and the remark/rehype plugins are not hot-reloaded** — after changing them,
  **restart the dev server** (`src/` CSS/components do hot-reload).
- Base path is `/veilgate` (env-overridable `DOCS_BASE_PATH`); the build nests `dist/<base>/`.
- `<title>` is a short name; keep it stable. Use the `add-docs-page` skill to add a page.
