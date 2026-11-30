import { visit } from 'unist-util-visit';

/**
 * Wraps every code block in the design's labelled frame.
 *
 * The reference draws code as a bordered box with a bar across the top
 * carrying the language on the left and a Copy control on the right:
 *
 *   <div class="code">
 *     <div class="code__bar"><span>bash</span><button …>Copy</button></div>
 *     <pre>…</pre>
 *   </div>
 *
 * Expressive Code used to provide this and went with Starlight. Shiki (built
 * into Astro) only emits the `<pre>`, so the frame is added here.
 *
 * The language label falls back to "code" for a fenced block with no language,
 * rather than rendering an empty bar.
 */
export function rehypeCodeFrame() {
  return (tree) => {
    visit(tree, 'element', (node, index, parent) => {
      if (node.tagName !== 'pre' || !parent || index === null) return;
      // Already wrapped — visit() walks what we insert.
      if (parent.type === 'element' && parent.properties?.class === 'code') return;

      const code = node.children?.find((c) => c.tagName === 'code');
      const fromClass = (code?.properties?.className ?? [])
        .map(String)
        .find((c) => c.startsWith('language-'));
      const lang = node.properties?.dataLanguage ?? fromClass?.slice('language-'.length) ?? 'code';

      // The design labels each block with a filename. When a fence carries
      // `title="…"` use it; otherwise fall back to a readable label — shells
      // read as "terminal", everything else as its language name — so the bare
      // token (`ts`, `bash`) never shows.
      const NAMES = {
        ts: 'TypeScript', tsx: 'TypeScript', typescript: 'TypeScript',
        js: 'JavaScript', jsx: 'JavaScript', javascript: 'JavaScript',
        mjs: 'JavaScript', cjs: 'JavaScript',
        json: 'JSON', jsonc: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML',
        md: 'Markdown', markdown: 'Markdown', html: 'HTML', css: 'CSS',
        diff: 'Diff', text: 'Text', txt: 'Text', code: 'Code',
      };
      const SHELL = new Set(['bash', 'sh', 'shell', 'zsh', 'console']);
      const key = String(lang).toLowerCase();
      const auto = SHELL.has(key) ? 'terminal' : NAMES[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
      const label = node.properties?.dataTitle ?? auto;

      parent.children[index] = {
        type: 'element',
        tagName: 'div',
        properties: { class: 'code' },
        children: [
          {
            type: 'element',
            tagName: 'div',
            properties: { class: 'code-head' },
            children: [
              { type: 'element', tagName: 'span', properties: {}, children: [{ type: 'text', value: String(label) }] },
              {
                type: 'element',
                tagName: 'button',
                properties: { type: 'button', class: 'copy', 'data-copy': true },
                children: [{ type: 'text', value: 'Copy' }],
              },
            ],
          },
          node,
        ],
      };
    });
  };
}
