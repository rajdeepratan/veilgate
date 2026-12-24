/** One readable value in the prompt, and how to put its redacted form back. */
export interface Slot {
  /** The key the value sits under. The evaluator sees it as context. */
  label: string;
  value: string;
  apply(redacted: string): void;
}

export interface Collected {
  /** A copy of the prompt; `apply` writes into it. */
  prompt: unknown;
  slots: Slot[];
  /** Every distinct object key found inside structured values. */
  keys: Set<string>;
  /** The kinds of content that cannot be read. */
  unreadable: string[];
  /** Malformed or unwalkable structures, which could hide readable text. Never forwarded. */
  uncheckable: string[];
}

type Holder = Record<string, unknown>;

const TEXT_MEDIA = /^(text(\/.*)?|application\/json|[^/]+\/[^/]+\+json)$/;
const BASE64 = /^[A-Za-z0-9+/_-]*={0,2}$/;

const isObject = (value: unknown): value is Holder =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isPlain = (value: unknown): value is Holder => {
  if (!isObject(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

/** Plain objects and arrays are copied; URLs, byte arrays and the like are shared, never written. */
function copy(value: unknown, parents = new Set<object>()): unknown {
  if (!Array.isArray(value) && !isPlain(value)) return value;
  // A cycle is left as it is; it has no JSON form, so `serialised` rejects it.
  if (parents.has(value)) return value;
  parents.add(value);
  const result = Array.isArray(value)
    ? value.map((item) => copy(item, parents))
    : Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v, parents)]));
  parents.delete(value);
  return result;
}

/** Binary data would serialise to numbers that pass inspection without being read. */
function rejectBinary(this: Holder, key: string, value: unknown): unknown {
  const raw = this[key];
  if (ArrayBuffer.isView(raw) || raw instanceof ArrayBuffer) throw new TypeError("binary value");
  return value;
}

/** The UTF-8 text of base64 or byte data, or undefined when it is not clean text. */
function decode(data: unknown): string | undefined {
  let bytes: Uint8Array;
  if (data instanceof Uint8Array) bytes = data;
  else if (typeof data === "string" && BASE64.test(data.replace(/\s/g, ""))) {
    bytes = Buffer.from(data, "base64");
  } else return undefined;
  try {
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    // NUL means binary or UTF-16, which the detectors would read straight past.
    return text.includes("\0") ? undefined : text;
  } catch {
    return undefined;
  }
}

/**
 * JSON written with \u escapes hides text from the detectors. They are decoded in place, without
 * parsing. A space follows each escaped line break or tab, so it does not run into the next value.
 */
function unescaped(text: string): string {
  return text.replace(/\\(?:u([0-9a-fA-F]{4})|[^])/g, (match, hex: string | undefined) => {
    if (!hex) return /[bfnrt]/.test(match[1]!) ? `${match} ` : match;
    const code = parseInt(hex, 16);
    // Control characters, quotes, backslashes and surrogates stay escaped.
    const keep = code < 0x20 || code === 0x22 || code === 0x5c || (code >= 0xd800 && code <= 0xdfff);
    if (!keep) return String.fromCharCode(code);
    return code < 0x20 ? `${match} ` : match;
  });
}

/** Gather everything readable in a v4 prompt, and name what is not. */
export function collect(input: unknown): Collected {
  const prompt = copy(input);
  const slots: Slot[] = [];
  const keys = new Set<string>();
  const unreadable: string[] = [];
  const uncheckable: string[] = [];

  const string = (holder: Holder, prop: string): void => {
    const value = holder[prop];
    if (typeof value === "string") {
      slots.push({ label: prop, value, apply: (redacted) => (holder[prop] = redacted) });
    } else if (value !== undefined) uncheckable.push(prop);
  };

  /** Any JSON value: strings and numbers become slots, object keys are recorded. */
  const json = (holder: Holder, prop: string, label: string): void => {
    const value = holder[prop];
    if (typeof value === "string" || typeof value === "number") {
      const original = String(value);
      slots.push({
        label,
        value: original,
        // An untouched number stays a number.
        apply: (redacted) => {
          if (redacted !== original) holder[prop] = redacted;
        },
      });
    } else if (Array.isArray(value)) {
      value.forEach((_, i) => json(value as unknown as Holder, String(i), label));
    } else if (isPlain(value)) {
      for (const key of Object.keys(value)) {
        keys.add(key);
        json(value, key, key);
      }
    } else if (value !== null && value !== undefined && typeof value !== "boolean") {
      unreadable.push("value");
    }
  };

  /** A structured value is walked in its JSON form, which is what a provider sends. */
  const serialised = (holder: Holder, prop: string): void => {
    try {
      const text = JSON.stringify(holder[prop], rejectBinary);
      if (text !== undefined) holder[prop] = JSON.parse(text);
    } catch {
      uncheckable.push(`${prop} with no JSON form`);
      return;
    }
    json(holder, prop, prop);
  };

  const file = (item: Holder): void => {
    if (item.filename !== undefined) string(item, "filename");
    const mediaType = String(item.mediaType ?? "");
    const tagged = isPlain(item.data) ? item.data : undefined;
    // Any other object could wrap readable text.
    const opaque = item.data instanceof Uint8Array || item.data instanceof ArrayBuffer || item.data instanceof URL;
    if (isObject(item.data) && !tagged && !opaque) {
      uncheckable.push("file data");
      return;
    }
    const base = mediaType.split(";")[0]!.trim().toLowerCase();
    const isJson = /json$/.test(base);
    if (tagged?.type === "text") {
      const inline = tagged.text;
      if (!isJson || typeof inline !== "string") return string(tagged, "text");
      const scanned = unescaped(inline);
      slots.push({
        label: "text",
        value: scanned,
        apply: (redacted) => {
          if (redacted !== scanned) tagged.text = redacted;
        },
      });
      return;
    }

    // The SDK tags file data; a direct `redactPrompt` caller may pass the bytes themselves.
    const holder = tagged?.type === "data" ? tagged : item;
    const data = holder.data;
    const decoded = TEXT_MEDIA.test(base) ? decode(data) : undefined;
    const text = decoded !== undefined && isJson ? unescaped(decoded) : decoded;
    if (text === undefined) {
      unreadable.push(`file (${base})`);
      return;
    }
    slots.push({
      label: "file",
      value: text,
      apply: (redacted) => {
        if (redacted === text) return;
        const bytes = Buffer.from(redacted, "utf8");
        holder.data = typeof data === "string" ? bytes.toString("base64") : new Uint8Array(bytes);
      },
    });
  };

  const output = (result: unknown): void => {
    if (!isPlain(result)) {
      uncheckable.push("tool output");
      return;
    }
    switch (result.type) {
      case "text":
      case "error-text":
        return string(result, "value");
      case "json":
      case "error-json":
        return serialised(result, "value");
      case "execution-denied":
        return string(result, "reason");
      case "content":
        if (Array.isArray(result.value)) return result.value.forEach(part);
        uncheckable.push("tool output (content)");
        return;
    }
    unreadable.push(`tool output (${String(result.type)})`);
  };

  const part = (item: unknown): void => {
    if (!isPlain(item)) {
      uncheckable.push("part");
      return;
    }
    switch (item.type) {
      case "text":
      case "reasoning":
        return string(item, "text");
      case "file":
      case "reasoning-file":
        return file(item);
      case "tool-call":
        return serialised(item, "input");
      case "tool-result":
        return output(item.output);
      case "tool-approval-response":
        return string(item, "reason");
      default:
        unreadable.push(String(item.type));
    }
  };

  for (const message of prompt as unknown[]) {
    if (isPlain(message) && typeof message.content === "string") string(message, "content");
    else if (isPlain(message) && Array.isArray(message.content)) message.content.forEach(part);
    else uncheckable.push("message");
  }

  return { prompt, slots, keys, unreadable, uncheckable };
}
