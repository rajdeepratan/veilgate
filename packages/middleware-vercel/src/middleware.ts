import { rehydrate } from "veilgate";
import type { LanguageModelV4Middleware } from "@ai-sdk/provider";
import { RedactionBlockedError } from "./errors.js";
import { redactPrompt } from "./prompt.js";
import type { RedactPromptOptions } from "./prompt.js";

export { RedactionBlockedError };

export interface RedactionMiddlewareOptions extends RedactPromptOptions {
  /**
   * What a REROUTE_LOCAL decision does in a single-model middleware (there is no second model to
   * reroute to): `"redact"` (default) forwards the redacted prompt; `"throw"` refuses the request.
   */
  onReroute?: "redact" | "throw";
}

/**
 * Create a Vercel AI SDK `LanguageModelV4Middleware` that redacts PII/secrets from the prompt before
 * the model sees it and re-hydrates the model's text response. Non-streaming (`wrapGenerate`) only.
 */
export function createRedactionMiddleware(
  options: RedactionMiddlewareOptions = {},
): LanguageModelV4Middleware {
  return {
    specificationVersion: "v4",
    async wrapGenerate({ model, params }) {
      const { prompt, vault, blocked, decisions } = await redactPrompt(params.prompt, options);
      if (blocked) throw new RedactionBlockedError(decisions);
      if (options.onReroute === "throw" && decisions.some((d) => d.action === "REROUTE_LOCAL")) {
        throw new RedactionBlockedError(decisions);
      }

      const result = await model.doGenerate({ ...params, prompt });
      const content = result.content.map((part) =>
        part.type === "text" ? { ...part, text: rehydrate(part.text, vault) } : part,
      );
      return { ...result, content };
    },
    // Fail closed: streaming is not supported yet, and silently passing a stream through would send
    // the UN-redacted prompt to the model. Refuse instead of leaking.
    async wrapStream() {
      throw new Error(
        "veilgate: streaming is not supported yet — a streamed call would bypass redaction. " +
          "Use a non-streaming call (generateText), or redact before streaming.",
      );
    },
  };
}
