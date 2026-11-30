/**
 * veilgate-langchain — a LangChain Runnable that redacts PII/secrets from chat
 * messages with veilgate and re-hydrates the model's reply.
 *
 * ```ts
 * import { withRedaction } from "veilgate-langchain";
 * const safe = withRedaction(chatModel);
 * const reply = await safe.invoke([new HumanMessage("My name is Alice Johnson.")]);
 * ```
 *
 * Non-streaming (`invoke`) only; the Runnable always redacts before invoking the model.
 */
export const VERSION = "0.1.0";

export { withRedaction, RedactionBlockedError } from "./runnable.js";
export type { RedactionRunnableOptions, InvokableModel } from "./runnable.js";
export { redactMessages, rehydrateMessage } from "./messages.js";
export type { RedactMessagesResult } from "./messages.js";
