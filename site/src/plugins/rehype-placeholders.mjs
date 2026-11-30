/**
 * Wraps redaction placeholders — `[REDACTED_SSN_1]`, `[REDACTED_PII_2]`, … — in
 * the design's inked bar.
 *
 * In the datasheet system a placeholder is drawn as a solid bar (ink on the
 * paper, paper on the ink): `--bar` / `--on-bar`. Inside code it takes the
 * class `p`, in running prose `ph`; both resolve to the same rule in
 * veilgate.css. The token is the one thing Veilgate puts on the page that the
 * cloud model is allowed to see, so it reads as redacted everywhere it appears.
 *
 * A manual walk rather than `unist-util-visit`, because the class depends on
 * whether the text sits inside a `<code>`/`<pre>` (Shiki has already tokenised
 * code into nested spans by the time rehype runs, so the ancestor chain is what
 * distinguishes code from prose).
 */

const TOKEN = /\[REDACTED_[A-Z0-9_]+\]/g;

function split(value, cls) {
  const out = [];
  let last = 0;
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(value))) {
    if (m.index > last) out.push({ type: 'text', value: value.slice(last, m.index) });
    out.push({
      type: 'element',
      tagName: 'span',
      properties: { class: cls },
      children: [{ type: 'text', value: m[0] }],
    });
    last = m.index + m[0].length;
  }
  if (!out.length) return null;
  if (last < value.length) out.push({ type: 'text', value: value.slice(last) });
  return out;
}

function walk(node, inCode) {
  if (!node.children) return;
  const code = inCode || node.tagName === 'code' || node.tagName === 'pre';
  const next = [];
  for (const child of node.children) {
    if (child.type === 'text') {
      const rep = split(child.value, code ? 'p' : 'ph');
      if (rep) next.push(...rep);
      else next.push(child);
    } else {
      walk(child, code);
      next.push(child);
    }
  }
  node.children = next;
}

export function rehypePlaceholders() {
  return (tree) => walk(tree, false);
}
