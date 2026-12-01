/**
 * Shiki themes for the Marker + Material You design's code palette.
 *
 * Code blocks sit on the inverse surface, dark in both modes, so both themes
 * use the dark palette: garnet-light bold keywords, white bold function names,
 * pale-grey strings, garnet-container numbers and constants, muted italic
 * comments. Only the foreground and background differ between light and dark.
 * (The file keeps its historical name; astro.config.mjs imports it.)
 */

const SCOPES = (c) => [
  { scope: ['comment', 'punctuation.definition.comment', 'string.comment'], settings: { foreground: c.com, fontStyle: 'italic' } },
  { scope: ['string', 'string.quoted', 'string.template', 'constant.other.symbol', 'punctuation.definition.string', 'meta.jsx.children'], settings: { foreground: c.str } },
  { scope: ['constant.numeric', 'constant.language', 'constant.language.boolean', 'constant.language.null', 'constant.language.undefined', 'support.constant'], settings: { foreground: c.num } },
  { scope: ['keyword', 'keyword.control', 'keyword.operator.new', 'keyword.operator.expression', 'keyword.operator.logical', 'storage', 'storage.type', 'storage.modifier', 'variable.language', 'keyword.other'], settings: { foreground: c.kw, fontStyle: 'bold' } },
  { scope: ['entity.name.function', 'support.function', 'meta.function-call.generic', 'entity.name.tag'], settings: { foreground: c.fn, fontStyle: 'bold' } },
  { scope: ['entity.name.type', 'support.type', 'support.class', 'entity.name.class', 'entity.other.inherited-class'], settings: { foreground: c.fg } },
  { scope: ['variable', 'variable.other', 'variable.parameter', 'meta.definition.variable', 'meta.object-literal.key', 'support.type.property-name', 'entity.name.label'], settings: { foreground: c.fg } },
  { scope: ['keyword.operator', 'punctuation', 'meta.brace'], settings: { foreground: c.fg } },
];

const PALETTE = { kw: '#ffb3b0', fn: '#ffffff', str: '#d6d2d5', num: '#ffdad8', com: '#a3a0a4' };

export const veilgateLight = {
  name: 'veilgate-light',
  type: 'dark',
  colors: { 'editor.foreground': '#f3eff1', 'editor.background': '#313032' },
  tokenColors: SCOPES({ ...PALETTE, fg: '#f3eff1' }),
};

export const veilgateDark = {
  name: 'veilgate-dark',
  type: 'dark',
  colors: { 'editor.foreground': '#e5e1e3', 'editor.background': '#0b0a0c' },
  tokenColors: SCOPES({ ...PALETTE, fg: '#e5e1e3' }),
};
