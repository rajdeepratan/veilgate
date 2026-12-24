---
name: add-docs-page
description: Add a page to the Astro docs site — use when documenting a new package, guide, or reference topic in site/
argument-hint: [group/slug]
generated_by: slashforge@5.4.0
generated_at: 2026-12-24T17:40:25.398Z
---

## Before starting

Read `site/.claude/rules/docs-site.md`. Pages are markdown in `site/src/content/docs/<group>/`,
wired through `site/src/nav.ts`.

## Steps

1. Create `site/src/content/docs/<group>/<slug>.md` (group is `guides`, `packages`, or `reference`).
   Frontmatter: `title` (short, stable) and `description` (one sentence, becomes the lede).
2. **Register it in `site/src/nav.ts`** — add a `{ label, slug, note }` item to the right group.
   `note` is the 3rd stamp cell (e.g. "Monorepo map"); packages also take `tests`. Order in the
   array is reading order; everything (spine, pager, flow number, stamp) derives from this.
3. Write the body in markdown using the pipeline conventions:
   - Code fences carry a filename: `` ```ts title="first.ts" ``; shell fences show "terminal".
   - Callouts: `:::tip[Next]` / `:::note` / `:::caution`.
   - Tables render as `.tbl`; a cell that is exactly a policy action becomes a chip automatically.
   - For a diagram, author raw HTML using the `.arch-*` / `.lad` classes already in `site.css`.
4. Run it: `cd site && npm run dev` → `http://localhost:4322/veilgate/<group>/<slug>`.

## Verify

- [ ] Page appears on the spine in the right group, with the correct `NN / <total>` flow number
- [ ] Pager prev/next and the stamp are correct (they come from `nav.ts` order)
- [ ] `cd site && npm run build` is clean and the page is in `dist/veilgate/`
- [ ] If you touched `astro.config.mjs` or a plugin, **restart the dev server** (not hot-reloaded)
