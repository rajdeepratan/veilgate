import { redact } from "veilgate";
import type { ChatMessage, Decision, RedactOptions, Vault } from "veilgate";
import type { LanguageModelV2Prompt } from "@ai-sdk/provider";

export interface RedactPromptResult {
  /** A redacted deep copy of the prompt (the input is never mutated). */
  prompt: LanguageModelV2Prompt;
  vault: Vault;
  blocked: boolean;
  decisions: Decision[];
}

interface TextRef {
  get(): string;
  set(value: string): void;
}

/** A loose view of a prompt message, enough to walk text parts without coupling to exact types. */
interface LooseMessage {
  content: string | LoosePart[];
}
interface LoosePart {
  type?: string;
  text?: string;
}

/**
 * Redact the text of a Vercel AI SDK prompt. Every text part (and string system content) is run
 * through one `redact()` call so the vault is shared and cross-part context is preserved. Non-text
 * parts (files, tool calls, reasoning) pass through untouched. The input is deep-cloned, never mutated.
 */
export async function redactPrompt(
  prompt: LanguageModelV2Prompt,
  options: RedactOptions,
): Promise<RedactPromptResult> {
  const clone = structuredClone(prompt) as unknown as LooseMessage[];

  const refs: TextRef[] = [];
  for (const message of clone) {
    if (message === null || typeof message !== "object") continue;
    if (typeof message.content === "string") {
      refs.push({
        get: () => message.content as string,
        set: (value) => {
          message.content = value;
        },
      });
    } else if (Array.isArray(message.content)) {
      for (const part of message.content) {
        if (part !== null && typeof part === "object" && part.type === "text" && typeof part.text === "string") {
          refs.push({
            get: () => part.text as string,
            set: (value) => {
              part.text = value;
            },
          });
        }
      }
    }
  }

  if (refs.length === 0) {
    const empty = await redact("", options);
    return { prompt: clone as unknown as LanguageModelV2Prompt, vault: empty.vault, blocked: false, decisions: [] };
  }

  const payload: ChatMessage[] = refs.map((ref) => ({ role: "user", content: ref.get() }));
  const result = await redact(payload, { ...options, format: "chat" });
  const output = result.output as ChatMessage[];
  refs.forEach((ref, i) => ref.set(output[i]!.content));

  return {
    prompt: clone as unknown as LanguageModelV2Prompt,
    vault: result.vault,
    blocked: result.blocked,
    decisions: result.decisions,
  };
}
