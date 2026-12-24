/**
 * Reversible token vault. Stores the original value behind a typed, per-type incrementing
 * placeholder so a redacted payload can be re-hydrated when the model's response streams back.
 * In-memory only; a Redis-backed implementation is a later cycle.
 */
export class Vault {
  private readonly map = new Map<string, string>();
  private readonly counters = new Map<string, number>();

  /**
   * Skip the numbers of any placeholders already written in `text`, so a new value is never stored
   * under one that an earlier conversation used.
   */
  reserve(text: string): void {
    for (const [, type, digits] of text.matchAll(/\[REDACTED_([A-Z0-9_]+)_(\d{1,9})\]/g)) {
      this.counters.set(type!, Math.max(this.counters.get(type!) ?? 0, Number(digits)));
    }
  }

  /** Store `value` under a new `[REDACTED_<TYPE>_<n>]` placeholder and return the placeholder. */
  store(value: string, type: string): string {
    const next = (this.counters.get(type) ?? 0) + 1;
    this.counters.set(type, next);
    const placeholder = `[REDACTED_${type}_${next}]`;
    this.map.set(placeholder, value);
    return placeholder;
  }

  /** Resolve a placeholder back to its original value, or undefined if unknown. */
  get(placeholder: string): string | undefined {
    return this.map.get(placeholder);
  }

  /** All [placeholder, original] pairs, in insertion order. */
  entries(): [string, string][] {
    return [...this.map.entries()];
  }
}

/**
 * Replace every stored placeholder in `text` with its original value. A stored value can itself
 * contain another placeholder (e.g. the regex fast-path redacts a substring, then a policy rule
 * redacts the whole span), so this repeats until no placeholder remains, bounded by the number of
 * entries to guarantee termination.
 */
export function rehydrate(text: string, vault: Vault): string {
  const entries = vault.entries();
  let out = text;
  for (let pass = 0; pass <= entries.length; pass++) {
    let changed = false;
    for (const [placeholder, original] of entries) {
      if (out.includes(placeholder)) {
        out = out.split(placeholder).join(original);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return out;
}
