# Deploying the docs to Vercel

The docs site is a **static Astro build** served at **https://rajdeepratan.com/veilgate**, as its
**own Vercel project** — the same setup as `rajdeepratan.com/slashforge`. It needs no adapter and no
server; Vercel hosts the built `dist/` directory. The apex-domain routing that sends
`rajdeepratan.com/veilgate/*` to this project lives on the **main `rajdeepratan.com` site/project**
(a path rewrite), exactly like the `/slashforge` path — this repo only needs to build content under
`/veilgate`, which it already does (`base: /veilgate`).

## Vercel project settings

| Setting | Value |
|---|---|
| Framework preset | **Astro** |
| Root directory | `site` |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output directory | `dist` |

`npm run build` also runs the `postbuild` step automatically (npm lifecycle), which writes the
`/` → `/veilgate` redirect stub and builds the **Pagefind** search index. `pagefind` is a
`devDependency`, so Vercel installs it during `npm install` — no extra setup.

## Environment variables

Both the canonical URL and the base path are env-driven (see `astro.config.mjs`), so nothing is
hardcoded:

| Variable | Value | Purpose |
|---|---|---|
| `DOCS_SITE` | `https://rajdeepratan.com` | Canonical URLs + sitemap origin |
| `DOCS_BASE_PATH` | `/veilgate` | Path the docs are served under (this is also the default) |

## How the paths work

The build emits into `dist/veilgate/` and writes a `dist/index.html` that redirects `/` →
`/veilgate`. So when Vercel serves `dist/` at the domain:

- `rajdeepratan.com/veilgate` → the docs home
- `rajdeepratan.com/veilgate/<page>` → each page (links and assets are all prefixed with `/veilgate`)
- `rajdeepratan.com/` → redirects to `/veilgate`

> **Subpath routing (same as `/slashforge`).** This project builds everything under `/veilgate`, so
> `rajdeepratan.com/` is never served from here. The main `rajdeepratan.com` project forwards
> `/veilgate/*` to this project's deployment (a Vercel path rewrite), the same way `/slashforge/*` is
> routed. The `dist/index.html` root-redirect (`/` → `/veilgate`) only matters if this project's own
> `*.vercel.app` URL is opened directly, so it's harmless under the apex rewrite.

## Verify locally before deploying

```bash
cd site
DOCS_SITE=https://rajdeepratan.com npm run build
npm run preview   # serves the built dist/ — check search (⌘K) works here, not in `npm run dev`
```
