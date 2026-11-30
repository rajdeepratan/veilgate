/**
 * Shiki themes that match the datasheet design's code palette.
 *
 * The design highlights code lightly and warmly, not like a code editor:
 * keywords and function names are bold ink, strings are brown, numbers and
 * constants are signal orange, comments are muted italic, everything else is
 * plain ink. These two themes reproduce that in both the light and dark modes
 * (tokens use `--code-text/--code-str/--code-com/--brand-text`).
 */

const SCOPES = (c) => [
  { scope: ['comment', 'punctuation.definition.comment', 'string.comment'], settings: { foreground: c.com, fontStyle: 'italic' } },
  { scope: ['string', 'string.quoted', 'string.template', 'constant.other.symbol', 'punctuation.definition.string', 'meta.jsx.children'], settings: { foreground: c.str } },
  { scope: ['constant.numeric', 'constant.language', 'constant.language.boolean', 'constant.language.null', 'constant.language.undefined', 'support.constant'], settings: { foreground: c.num } },
  { scope: ['keyword', 'keyword.control', 'keyword.operator.new', 'keyword.operator.expression', 'keyword.operator.logical', 'storage', 'storage.type', 'storage.modifier', 'variable.language', 'keyword.other'], settings: { foreground: c.fg, fontStyle: 'bold' } },
  { scope: ['entity.name.function', 'support.function', 'meta.function-call.generic', 'entity.name.tag'], settings: { foreground: c.fg, fontStyle: 'bold' } },
  { scope: ['entity.name.type', 'support.type', 'support.class', 'entity.name.class', 'entity.other.inherited-class'], settings: { foreground: c.fg } },
  { scope: ['variable', 'variable.other', 'variable.parameter', 'meta.definition.variable', 'meta.object-literal.key', 'support.type.property-name', 'entity.name.label'], settings: { foreground: c.fg } },
  { scope: ['keyword.operator', 'punctuation', 'meta.brace'], settings: { foreground: c.fg } },
];

export const veilgateLight = {
  name: 'veilgate-light',
  type: 'light',
  colors: { 'editor.foreground': '#1a1814', 'editor.background': '#ebe6da' },
  tokenColors: SCOPES({ fg: '#1a1814', str: '#6e4a12', num: '#b03c0c', com: '#6f6a5e' }),
};

export const veilgateDark = {
  name: 'veilgate-dark',
  type: 'dark',
  colors: { 'editor.foreground': '#ece6d6', 'editor.background': '#1f1d17' },
  tokenColors: SCOPES({ fg: '#ece6d6', str: '#dcb878', num: '#ff7d43', com: '#958e7e' }),
};
