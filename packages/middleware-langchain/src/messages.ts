import { redact, rehydrate } from "veilgate";
import type { ChatMessage, Decision, RedactOptions, Vault } from "veilgate";
import type { BaseMessage, MessageContent, MessageContentComplex } from "@langchain/core/messages";

export interface RedactMessagesResult {
  messages: BaseMessage[];
  vault: Vault;
  blocked: boolean;
  decisions: Decision[];
}

/** Clone a message, preserving its class/prototype and fields, with new content. */
function cloneWithContent(message: BaseMessage, content: MessageContent): BaseMessage {
  return Object.assign(Object.create(Object.getPrototypeOf(message)), message, { content });
}

function isTextPart(part: unknown): part is MessageContentComplex & { text: string } {
  return (
    part !== null &&
    typeof part === "object" &&
    (part as { type?: unknown }).type === "text" &&
    typeof (part as { text?: unknown }).text === "string"
  );
}

type MessagePlan = { kind: "string"; slot: number } | { kind: "array"; parts: (number | null)[] };

/**
 * Redact the text of LangChain messages in one `redact()` pass (shared vault). String content and
 * `{type:"text"}` content-array parts are redacted; non-text parts pass through. Returns new message
 * instances; the input is never mutated.
 */
export async function redactMessages(
  messages: BaseMessage[],
  options: RedactOptions,
): Promise<RedactMessagesResult> {
  const texts: string[] = [];
  const plans: MessagePlan[] = [];

  for (const message of messages) {
    if (typeof message.content === "string") {
      plans.push({ kind: "string", slot: texts.length });
      texts.push(message.content);
    } else {
      const parts: (number | null)[] = [];
      for (const part of message.content) {
        if (isTextPart(part)) {
          parts.push(texts.length);
          texts.push(part.text);
        } else {
          parts.push(null);
        }
      }
      plans.push({ kind: "array", parts });
    }
  }

  if (texts.length === 0) {
    const empty = await redact("", options);
    return {
      messages: messages.map((m) => cloneWithContent(m, m.content)),
      vault: empty.vault,
      blocked: false,
      decisions: [],
    };
  }

  const payload: ChatMessage[] = texts.map((text) => ({ role: "user", content: text }));
  const result = await redact(payload, { ...options, format: "chat" });
  const redacted = (result.output as ChatMessage[]).map((m) => m.content);

  const out = messages.map((message, mi) => {
    const plan = plans[mi]!;
    if (plan.kind === "string") {
      return cloneWithContent(message, redacted[plan.slot]!);
    }
    const content = (message.content as MessageContentComplex[]).map((part, i) => {
      const slot = plan.parts[i];
      return slot === null || slot === undefined ? part : { ...part, text: redacted[slot]! };
    });
    return cloneWithContent(message, content);
  });

  return { messages: out, vault: result.vault, blocked: result.blocked, decisions: result.decisions };
}

/** Re-hydrate the text content of a message (e.g. a model's reply) with the vault. */
export function rehydrateMessage(message: BaseMessage, vault: Vault): BaseMessage {
  if (typeof message.content === "string") {
    return cloneWithContent(message, rehydrate(message.content, vault));
  }
  const content = message.content.map((part) =>
    isTextPart(part) ? { ...part, text: rehydrate(part.text, vault) } : part,
  );
  return cloneWithContent(message, content);
}
