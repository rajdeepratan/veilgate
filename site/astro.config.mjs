// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import remarkDirective from 'remark-directive';
import { remarkCallouts } from './src/plugins/remark-callouts.mjs';
import { rehypeCodeFrame } from './src/plugins/rehype-code-frame.mjs';
import { rehypeTableWrap } from './src/plugins/rehype-table-wrap.mjs';
import { rehypePlaceholders } from './src/plugins/rehype-placeholders.mjs';
import { rehypePolicyChips } from './src/plugins/rehype-policy-chips.mjs';
import { veilgateLight, veilgateDark } from './src/shiki-datasheet.mjs';

// Both values are env-overridable so the same build works for any hosting
// target without editing this file. `site` feeds canonical URLs and the
// sitemap; `base` is the path the docs are served under.
const site = process.env.DOCS_SITE ?? 'http://localhost:4321';
const base = process.env.DOCS_BASE_PATH ?? '/veilgate';

export default defineConfig({
  site,
  base,

  // Serve slashless URLs with no redirect: emit `foo.html` (not `foo/index.html`)
  // and build every link and the canonical tag without a trailing slash.
  trailingSlash: 'never',
  build: { format: 'file' },

  // Emit into dist/<base>/ so the built paths match the served URLs exactly.
  // Astro's `base` only rewrites URLs inside the HTML — it does not nest the
  // output — so on a host that serves dist/ at the domain root every
  // /veilgate/... URL would 404. Nesting outDir removes the need for a
  // rewrite rule, and works the same on any static host.
  outDir: `./dist${base}`,

  integrations: [sitemap()],

  vite: {
    build: {
      // Keep classic media-query syntax so older Safari still gets responsive
      // rules (Astro's CSS minifier otherwise emits Level 4 range syntax).
      cssTarget: ['safari13', 'chrome80', 'firefox78', 'edge88'],
    },
  },

  markdown: {
    // Shiki, built into Astro — with the datasheet code palette (bold ink
    // keywords, brown strings, orange numbers, muted comments) rather than a
    // code-editor theme, so code matches the design.
    shikiConfig: {
      themes: { light: veilgateLight, dark: veilgateDark },
      wrap: false,
      // Carry a fence's `title="…"` through to the `<pre>` so the code frame
      // can label the block with a filename (first.ts) rather than its bare
      // language. Markdown: ```ts title="first.ts".
      transformers: [
        {
          name: 'code-title',
          pre(node) {
            const raw = this.options.meta?.__raw ?? '';
            const m = raw.match(/title="([^"]+)"/);
            if (m) node.properties['dataTitle'] = m[1];
          },
        },
      ],
    },
    // remark-directive parses the `:::note` syntax; remarkCallouts turns it
    // into the design's callout markup. Order matters — the parser runs first.
    remarkPlugins: [remarkDirective, remarkCallouts],
    rehypePlugins: [rehypeCodeFrame, rehypeTableWrap, rehypePlaceholders, rehypePolicyChips],
  },
});
