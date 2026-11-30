import { visit } from 'unist-util-visit';

/**
 * Renders a policy-action table cell as the design's chip.
 *
 * The datasheet shows the four actions as colour-coded chips (allow green,
 * redact amber, reroute blue, block red) wherever they appear in a table. The
 * markdown writes them as inline code in the first column (`` `ALLOW` ``), so
 * any `<td>` whose entire text is exactly one action name is swapped for the
 * matching chip. Colour is never the only signal — the word stays inside it.
 *
 * Exact-match only, so a cell that merely mentions an action in a sentence is
 * left as prose.
 */

const MAP = {
  ALLOW: 'allow',
  REDACT_AND_FORWARD: 'redact',
  REROUTE_LOCAL: 'reroute',
  BLOCK: 'block',
};

function textOf(node) {
  if (!node) return '';
  if (node.type === 'text') return node.value;
  return (node.children || []).map(textOf).join('');
}

export function rehypePolicyChips() {
  return (tree) => {
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'td') return;
      const text = textOf(node).trim();
      const variant = MAP[text];
      if (!variant) return;
      node.children = [
        {
          type: 'element',
          tagName: 'span',
          properties: { class: `chip ${variant}` },
          children: [{ type: 'text', value: text }],
        },
      ];
    });
  };
}
