import { redact, scanText, Vault } from "veilgate";
import type { Decision, RedactOptions } from "veilgate";
import type { LanguageModelV4Prompt } from "@ai-sdk/provider";
import { collect } from "./collect.js";
import { UninspectableContentError } from "./errors.js";

export interface RedactPromptOptions extends RedactOptions {
  /**
   * What content that cannot be read (images, PDFs, file URLs, unknown parts) does: `"throw"`
   * (default) refuses the request; `"allow"` forwards it unchanged and uninspected.
   */
  onUninspectable?: "throw" | "allow";
}

export interface RedactPromptResult {
  /** A redacted copy of the prompt (the input is never mutated). */
  prompt: LanguageModelV4Prompt;
  vault: Vault;
  blocked: boolean;
  decisions: Decision[];
}

/**
 * Redact a Vercel AI SDK prompt: text, reasoning, tool-call inputs, tool results, reasons, text
 * files and file names. All values go through one `redact()` call so the vault is shared. Content
 * that cannot be read refuses the prompt. The input is never mutated.
 */
export async function redactPrompt(
  prompt: LanguageModelV4Prompt,
  options: RedactPromptOptions = {},
): Promise<RedactPromptResult> {
  const found = collect(prompt);
  if (found.uncheckable.length > 0) throw new UninspectableContentError(found.uncheckable);
  if (found.unreadable.length > 0 && options.onUninspectable !== "allow") {
    throw new UninspectableContentError(found.unreadable);
  }

  // Object keys cannot be replaced without changing the shape, so a sensitive one blocks. A key
  // the local regex matches is refused before redact(), so it never reaches Jev.
  const keys = [...found.keys];
  if (keys.some((key) => scanText(key).length > 0)) {
    // Nothing has been redacted yet, so no prompt is handed back.
    return {
      prompt: [],
      vault: new Vault(),
      blocked: true,
      decisions: [],
    };
  }

  // One string per item, so the key names reach the evaluator as context. Keys follow the values,
  // to get the same policy check.
  const items = [
    ...found.slots.map((slot) => ({ [slot.label]: slot.value })),
    ...keys.map((key) => ({ key })),
  ];
  const result = await redact({ items }, { ...options, format: "json" });
  const output = (result.output as { items: Record<string, string>[] }).items;
  found.slots.forEach((slot, i) => slot.apply(output[i]![slot.label]!));
  const sensitiveKey = keys.some((key, i) => output[found.slots.length + i]!.key !== key);
  const blocked = result.blocked || sensitiveKey;

  return {
    // A refused prompt is not handed back: it can still hold the blocked text or key.
    prompt: blocked ? [] : (found.prompt as LanguageModelV4Prompt),
    vault: result.vault,
    blocked,
    decisions: result.decisions,
  };
}
