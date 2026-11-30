import type { ChatMessage, Payload, PayloadFormat, Span } from "../types.js";

/** Map of spanId -> replacement text. Missing ids keep their original span text. */
export type Replacements = Map<string, string>;

export interface ChunkResult {
  spans: Span[];
  format: PayloadFormat;
  /** Reassemble the payload, substituting any span whose id is in `replacements`. */
  rebuild: (replacements: Replacements) => Payload;
}

/** Infer the payload format from its runtime shape. */
export function inferFormat(payload: Payload): PayloadFormat {
  if (typeof payload === "string") return "text";
  if (
    Array.isArray(payload) &&
    payload.every((m) => m !== null && typeof m === "object" && "content" in m)
  ) {
    return "chat";
  }
  return "json";
}

/** Split a payload into spans, with a format-aware `rebuild`. */
export function chunk(payload: Payload, format?: PayloadFormat): ChunkResult {
  const fmt = format ?? inferFormat(payload);
  if (fmt === "text") return chunkText(payload as string);
  if (fmt === "chat") return chunkChat(payload as ChatMessage[]);
  return chunkJson(payload as Record<string, unknown>);
}

type TextSegment =
  | { kind: "span"; id: string; text: string }
  | { kind: "fixed"; text: string };

function chunkText(text: string): ChunkResult {
  const segments: TextSegment[] = [];
  const spans: Span[] = [];
  // A terminator is one or more of . ! ? followed by whitespace or end-of-string.
  const re = /([.!?]+)(\s+|$)/g;
  let last = 0;
  let idx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const spanEnd = m.index + m[1]!.length; // include the terminator punctuation
    const spanText = text.slice(last, spanEnd);
    const id = `s${idx++}`;
    segments.push({ kind: "span", id, text: spanText });
    spans.push({ id, text: spanText, path: "" });
    const sep = m[2]!;
    if (sep.length > 0) segments.push({ kind: "fixed", text: sep });
    last = re.lastIndex;
    // Guard against zero-length matches (shouldn't happen, but avoids an infinite loop).
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  if (last < text.length) {
    const id = `s${idx++}`;
    const spanText = text.slice(last);
    segments.push({ kind: "span", id, text: spanText });
    spans.push({ id, text: spanText, path: "" });
  }
  // Empty string -> no spans; still rebuildable to "".
  const rebuild = (replacements: Replacements): Payload =>
    segments
      .map((seg) =>
        seg.kind === "fixed" ? seg.text : replacements.get(seg.id) ?? seg.text,
      )
      .join("");
  return { spans, format: "text", rebuild };
}

type Locator = (string | number)[];

function chunkChat(messages: ChatMessage[]): ChunkResult {
  const spans: Span[] = [];
  const locators = new Map<string, Locator>();
  messages.forEach((msg, i) => {
    if (typeof msg.content === "string") {
      const id = `s${spans.length}`;
      spans.push({ id, text: msg.content, path: `[${i}].content` });
      locators.set(id, [i, "content"]);
    }
  });
  const rebuild = (replacements: Replacements): Payload => {
    const clone = structuredClone(messages);
    for (const [id, loc] of locators) {
      const text = replacements.get(id);
      if (text !== undefined) setAt(clone as unknown, loc, text);
    }
    return clone;
  };
  return { spans, format: "chat", rebuild };
}

function chunkJson(obj: Record<string, unknown>): ChunkResult {
  const spans: Span[] = [];
  const locators = new Map<string, Locator>();

  const visitValue = (value: unknown, loc: Locator, pathStr: string): void => {
    if (typeof value === "string") {
      const id = `s${spans.length}`;
      spans.push({ id, text: value, path: pathStr });
      locators.set(id, loc);
    } else if (value !== null && typeof value === "object") {
      visitContainer(value as Record<string, unknown> | unknown[], loc, pathStr);
    }
  };

  const visitContainer = (
    node: Record<string, unknown> | unknown[],
    loc: Locator,
    pathStr: string,
  ): void => {
    if (Array.isArray(node)) {
      node.forEach((v, i) => visitValue(v, [...loc, i], `${pathStr}[${i}]`));
    } else {
      for (const k of Object.keys(node)) {
        visitValue(node[k], [...loc, k], `${pathStr}.${k}`);
      }
    }
  };

  visitContainer(obj, [], "$");

  const rebuild = (replacements: Replacements): Payload => {
    const clone = structuredClone(obj);
    for (const [id, loc] of locators) {
      const text = replacements.get(id);
      if (text !== undefined) setAt(clone as unknown, loc, text);
    }
    return clone;
  };
  return { spans, format: "json", rebuild };
}

/** Set a nested value at `loc` (array of keys/indices) on `root`. */
function setAt(root: unknown, loc: Locator, value: string): void {
  let node = root as Record<string | number, unknown>;
  for (let i = 0; i < loc.length - 1; i++) {
    node = node[loc[i]!] as Record<string | number, unknown>;
  }
  node[loc[loc.length - 1]!] = value;
}
