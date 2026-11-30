import { HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { RunnableLambda } from "@langchain/core/runnables";
import type { Decision, RedactOptions } from "veilgate";
import { redactMessages, rehydrateMessage } from "./messages.js";

/** Thrown when the redaction policy blocks a message; the wrapped model is never invoked. */
export class RedactionBlockedError extends Error {
  readonly decisions: Decision[];
  constructor(decisions: Decision[]) {
    super("messages blocked by redaction policy");
    this.name = "RedactionBlockedError";
    this.decisions = decisions;
  }
}

export interface RedactionRunnableOptions extends RedactOptions {
  /** What a REROUTE_LOCAL decision does (no second model here): `"redact"` (default) or `"throw"`. */
  onReroute?: "redact" | "throw";
}

/** The minimal chat-model surface the runnable needs: `invoke(messages) -> reply`. */
export interface InvokableModel {
  invoke(messages: BaseMessage[]): Promise<BaseMessage>;
}

type RedactionInput = string | BaseMessage[];

/**
 * Wrap a LangChain chat model in a Runnable that redacts the input messages before the model sees
 * them and re-hydrates the reply. A blocked input throws `RedactionBlockedError` and the model is
 * never invoked. Composable in LCEL chains.
 */
export function withRedaction(
  model: InvokableModel,
  options: RedactionRunnableOptions = {},
): RunnableLambda<RedactionInput, BaseMessage> {
  return RunnableLambda.from(async (input: RedactionInput): Promise<BaseMessage> => {
    const messages = typeof input === "string" ? [new HumanMessage(input)] : input;
    if (!Array.isArray(messages)) {
      throw new TypeError(
        `withRedaction expects a string or an array of messages; got ${typeof input}. ` +
          "Convert a prompt to messages (e.g. promptValue.toChatMessages()) before this runnable.",
      );
    }
    const { messages: redacted, vault, blocked, decisions } = await redactMessages(messages, options);
    if (blocked) throw new RedactionBlockedError(decisions);
    if (options.onReroute === "throw" && decisions.some((d) => d.action === "REROUTE_LOCAL")) {
      throw new RedactionBlockedError(decisions);
    }
    const reply = await model.invoke(redacted);
    return rehydrateMessage(reply, vault);
  });
}
