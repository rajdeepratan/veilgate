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
}

type Holder = Record<string, unknown>;

const isObject = (value: unknown): value is Holder =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** Plain objects and arrays are copied; URLs, byte arrays and the like are shared, never written. */
function copy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copy);
  if (!isObject(value)) return value;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)]));
}

/** Gather everything readable in a v4 prompt. */
export function collect(input: unknown): Collected {
  const prompt = copy(input);
  const slots: Slot[] = [];
  const keys = new Set<string>();

  const string = (holder: Holder, prop: string): void => {
    const value = holder[prop];
    if (typeof value !== "string") return;
    slots.push({ label: prop, value, apply: (redacted) => (holder[prop] = redacted) });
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
    } else if (isObject(value)) {
      for (const key of Object.keys(value)) {
        keys.add(key);
        json(value, key, key);
      }
    }
  };

  const output = (result: unknown): void => {
    if (!isObject(result)) return;
    switch (result.type) {
      case "text":
      case "error-text":
        return string(result, "value");
      case "json":
      case "error-json":
        return json(result, "value", "value");
      case "execution-denied":
        return string(result, "reason");
      case "content":
        for (const item of result.value as unknown[]) part(item);
    }
  };

  const part = (item: unknown): void => {
    if (!isObject(item)) return;
    switch (item.type) {
      case "text":
      case "reasoning":
        return string(item, "text");
      case "tool-call":
        return json(item, "input", "input");
      case "tool-result":
        return output(item.output);
      case "tool-approval-response":
        return string(item, "reason");
    }
  };

  for (const message of prompt as unknown[]) {
    if (!isObject(message)) continue;
    if (typeof message.content === "string") string(message, "content");
    else if (Array.isArray(message.content)) message.content.forEach(part);
  }

  return { prompt, slots, keys };
}
