# Veilgate docs site

The documentation site for [Veilgate](../README.md), built with **Astro** — the same setup
as the SlashForge docs, re-pointed to base path `/veilgate`.

## Run it

```bash
cd site
npm install
npm run dev      # serves at http://localhost:<port>/veilgate
```

Astro picks a free port (4321 if available) and prints the URL. The home page lives at the
**base path** (`/veilgate`), not `/` — that's intentional, so the same build works when the
docs are mounted under a path on a shared domain.

## Build

```bash
npm run build    # → dist/veilgate/ , then root redirect + Pagefind search index
npm run preview  # serve the built output locally
```

The build emits into `dist/<base>/` so the on-disk paths match the served URLs with no
host-specific rewrite rules. A `dist/index.html` stub redirects `/` to the base path.

## Overriding the host

Both the public origin and the base path are env-overridable, so one build works anywhere:

```bash
DOCS_SITE=https://docs.example.com DOCS_BASE_PATH=/veilgate npm run build
```

## Structure

- `src/pages/index.astro` — the bespoke landing page
- `src/pages/[...slug].astro` — one route per doc, rendered through `DocsLayout`
- `src/content/docs/**/*.md` — the docs content (guides, packages, reference)
- `src/nav.ts` — the sidebar, reading order, and prev/next pager (single source)
- `src/layouts/`, `src/components/` — the shell (header, footer, search, TOC)
- `src/plugins/` — remark/rehype: callouts (`:::note`/`:::tip`/…), code frames, table wrapping
- `src/styles/site.css` — the whole design system, one stylesheet

To add a page: drop a Markdown file under `src/content/docs/` with `title` + `description`
frontmatter, then add it to a group in `src/nav.ts`.
