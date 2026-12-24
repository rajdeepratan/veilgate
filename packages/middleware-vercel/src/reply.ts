import { rehydrate } from "veilgate";
import type { Vault } from "veilgate";
import type { LanguageModelV4Content } from "@ai-sdk/provider";

/** Re-hydrate every string in a parsed JSON value. */
function restore(value: unknown, vault: Vault): unknown {
  if (typeof value === "string") return rehydrate(value, vault);
  if (Array.isArray(value)) return value.map((item) => restore(item, vault));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [rehydrate(k, vault), restore(v, vault)]),
  );
}

/**
 * Tool arguments arrive as a JSON string, so originals go into the parsed values and are
 * serialised again, which keeps quotes and backslashes escaped.
 */
function rehydrateArguments(input: string, vault: Vault): string {
  // No placeholder: keep the model's string, including numbers too large to re-serialise.
  if (rehydrate(input, vault) === input) return input;
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    return rehydrate(input, vault);
  }
  return JSON.stringify(restore(parsed, vault));
}

/**
 * Put the originals back into the model's text and tool-call arguments. Reasoning keeps its
 * placeholders, since changing it can invalidate a provider's signature.
 */
export function rehydrateContent(
  content: LanguageModelV4Content[],
  vault: Vault,
): LanguageModelV4Content[] {
  return content.map((part) => {
    if (part.type === "text") return { ...part, text: rehydrate(part.text, vault) };
    if (part.type === "tool-call") return { ...part, input: rehydrateArguments(part.input, vault) };
    return part;
  });
}
