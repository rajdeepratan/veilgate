<!-- generated_by: slashforge@5.4.0 generated_at: 2026-12-24T17:40:25.398Z -->

# Veilgate Docs Site

The Astro 7 documentation site for Veilgate. Renders the markdown in `src/content/docs/**` through a
bespoke "Marker + Material You" design (graphite + garnet). Not a pnpm-workspace member — it has its own `node_modules` and uses
`npm`. The library packages are at the repo root (see the root `CLAUDE.md`).

## Agent Orchestration

| When the user says... | Invoke |
|---|---|
| "add a docs page", "document X", change content/design/the site | `docs-developer` |
| "build a feature", "change the pipeline/nav" | `/slashforge-code` → `docs-developer` |
| "small change", "tiny fix" | `/slashforge-code -quick` |
| anything else | `developer` (root) |

`git` and `code-reviewer` are global agents at the repo root — inherited, not re-listed here.

## Project References

| Type | File |
|---|---|
| Rule | `site/.claude/rules/docs-site.md` |
| Skill | `site/.claude/skills/add-docs-page/SKILL.md` |
| Agent | `site/.claude/agents/docs-developer.md` |

## Tech Stack

| Concern | Choice |
|---|---|
| Framework | Astro 7 |
| Package manager | npm (standalone, not the pnpm workspace) |
| Styling | one hand-written stylesheet, `src/styles/site.css` (Marker + Material You, graphite + garnet) |
| Fonts | Martian Mono · Mona Sans · Kalam (Google Fonts) |
| Markdown | remark/rehype plugins in `src/plugins/` + Shiki (custom theme) |
| Search | Pagefind (postbuild) |

## Commands

```bash
cd site
npm install
npm run dev     # → http://localhost:4322/veilgate
npm run build   # → dist/veilgate/ (+ Pagefind index)
```

## Structure

```
src/content/docs/   markdown pages (guides/ · packages/ · reference/)
src/nav.ts          reading order → spine, pager, stamp, flow numbers
src/styles/site.css the whole design system
src/plugins/        remark-callouts · rehype-code-frame · -table-wrap · -placeholders · -policy-chips
src/shiki-datasheet.mjs  custom Shiki code theme (dark code palette, both modes)
design-handoff/marker-material-you/  the design reference (handoff README, CSS, page mocks)
src/layouts/, src/components/   Base, DocsLayout, Header, Head, SearchModal
```

## Key conventions (see `site/.claude/rules/docs-site.md`)

- Theme is a class on `<html class="vg light|dark">`, not `data-theme`. Colours are tokens.
- Add a page via the `add-docs-page` skill — create the markdown, then register it in `src/nav.ts`
  (everything derives from there; the page total is `FLAT.length`, never hardcoded).
- Code fences carry a filename: `` ```ts title="first.ts" ``; code colours come from
  `src/shiki-datasheet.mjs`, not a github theme.
- **Restart the dev server after editing `astro.config.mjs` or a plugin** — those are not
  hot-reloaded (only `src/` CSS/components are). This has caused "stale render" confusion.
- Keep content wording in the markdown and layout/styling in the design — they stay separate.
