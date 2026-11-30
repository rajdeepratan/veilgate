/**
 * Deterministic, high-confidence secret/PII patterns for the zero-latency fast-path.
 * Credit-card candidates are matched structurally here and gated by Luhn in `index.ts`
 * to avoid flagging benign 16-digit identifiers.
 */
export interface Pattern {
  type: string;
  regex: RegExp;
  /** When set, a match is kept only if this predicate passes (e.g. Luhn for cards). */
  validate?: (value: string) => boolean;
}

/** Luhn checksum; also enforces a plausible card length (13–19 digits). */
export function luhnValid(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

export const PATTERNS: Pattern[] = [
  { type: "AWS_KEY", regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { type: "GCP_KEY", regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  // Azure Storage account key: 88-char base64 ending in "==".
  { type: "AZURE_KEY", regex: /\b[A-Za-z0-9+/]{86}==\b/g },
  { type: "JWT", regex: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g },
  { type: "SSN", regex: /\b\d{3}-\d{2}-\d{4}\b/g },
  {
    type: "CREDIT_CARD",
    // 13–19 digits, optionally separated by single spaces or hyphens.
    regex: /\b\d(?:[ -]?\d){12,18}\b/g,
    validate: (value) => luhnValid(value.replace(/[ -]/g, "")),
  },
];
