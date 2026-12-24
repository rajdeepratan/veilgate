import { redact } from "veilgate";
import type { Decision, RedactOptions, Vault } from "veilgate";
import type { LanguageModelV4Prompt } from "@ai-sdk/provider";
import { collect } from "./collect.js";

export interface RedactPromptResult {
  /** A redacted copy of the prompt (the input is never mutated). */
  prompt: LanguageModelV4Prompt;
  vault: Vault;
  blocked: boolean;
  decisions: Decision[];
}

/**
 * Redact a Vercel AI SDK prompt: text, reasoning, tool-call inputs, tool results and reasons. All
 * values go through one `redact()` call so the vault is shared. The input is never mutated.
 */
export async function redactPrompt(
  prompt: LanguageModelV4Prompt,
  options: RedactOptions = {},
): Promise<RedactPromptResult> {
  const found = collect(prompt);

  // One string per item, so the key names reach the evaluator as context.
  const items = found.slots.map((slot) => ({ [slot.label]: slot.value }));
  const result = await redact({ items }, { ...options, format: "json" });
  const output = (result.output as { items: Record<string, string>[] }).items;
  found.slots.forEach((slot, i) => slot.apply(output[i]![slot.label]!));

  return {
    prompt: found.prompt as LanguageModelV4Prompt,
    vault: result.vault,
    blocked: result.blocked,
    decisions: result.decisions,
  };
}
