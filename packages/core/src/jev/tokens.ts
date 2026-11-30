import type { Span } from "../types.js";

/**
 * Cheap, dependency-free token estimate (~4 chars/token). Good enough to keep a batch
 * under the API's per-request cap; the exact tokenizer can replace this later.
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Greedily pack spans into batches whose combined estimated tokens stay under
 * `maxTokensPerCall`. A single span larger than the budget is emitted as its own
 * batch rather than dropped. `perSpanOverhead` accounts for the per-question framing
 * tokens the Jev request adds around each span.
 */
export function batchSpans(
  spans: Span[],
  maxTokensPerCall: number,
  perSpanOverhead = 0,
): Span[][] {
  const batches: Span[][] = [];
  let current: Span[] = [];
  let currentTokens = 0;
  for (const span of spans) {
    const cost = estimateTokens(span.text) + perSpanOverhead;
    if (current.length > 0 && currentTokens + cost > maxTokensPerCall) {
      batches.push(current);
      current = [];
      currentTokens = 0;
    }
    current.push(span);
    currentTokens += cost;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}
