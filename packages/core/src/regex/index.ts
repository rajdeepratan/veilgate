import { PATTERNS } from "./patterns.js";

export { luhnValid } from "./patterns.js";

export interface RegexMatch {
  type: string;
  value: string;
  index: number;
}

/**
 * Scan text for high-confidence secrets/PII. Returns non-overlapping matches sorted by
 * position; where patterns overlap, the earlier-starting (then longer) match wins.
 */
export function scanText(text: string): RegexMatch[] {
  const candidates: RegexMatch[] = [];
  for (const pattern of PATTERNS) {
    pattern.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pattern.regex.exec(text)) !== null) {
      const value = m[0];
      if (!pattern.validate || pattern.validate(value)) {
        candidates.push({ type: pattern.type, value, index: m.index });
      }
      if (pattern.regex.lastIndex === m.index) pattern.regex.lastIndex++;
    }
  }

  // Resolve overlaps: sort by start, then by longer value, and drop matches that
  // overlap one already kept.
  candidates.sort((a, b) =>
    a.index !== b.index ? a.index - b.index : b.value.length - a.value.length,
  );
  const kept: RegexMatch[] = [];
  let coveredUpTo = -1;
  for (const c of candidates) {
    if (c.index > coveredUpTo) {
      kept.push(c);
      coveredUpTo = c.index + c.value.length - 1;
    }
  }
  return kept;
}
