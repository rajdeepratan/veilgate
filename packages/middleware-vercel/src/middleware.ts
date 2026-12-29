import type { LanguageModelV4Middleware } from "@ai-sdk/provider";
import { RedactionBlockedError } from "./errors.js";
import { redactPrompt } from "./prompt.js";
import { rehydrateContent } from "./reply.js";
import type { RedactPromptOptions } from "./prompt.js";

export interface RedactionMiddlewareOptions extends RedactPromptOptions {
  /**
   * What a REROUTE_LOCAL decision does in a single-model middleware (there is no second model to
   * reroute to): `"throw"` (default) refuses the request, which covers a Jev failure only if the policy reroutes it;
   * `"redact"` forwards the prompt, with rerouted spans left as they are.
   */
  onReroute?: "redact" | "throw";
}

/**
 * Create a Vercel AI SDK `LanguageModelV4Middleware` that redacts PII/secrets from the prompt before
 * the model sees it and re-hydrates the reply's text and tool-call arguments. Non-streaming
 * (`wrapGenerate`) only.
 */
export function createRedactionMiddleware(
  options: RedactionMiddlewareOptions = {},
): LanguageModelV4Middleware {
  return {
    specificationVersion: "v4",
    async wrapGenerate({ model, params }) {
      const { prompt, vault, blocked, decisions } = await redactPrompt(params.prompt, options);
      if (blocked) throw new RedactionBlockedError(decisions);
      if (options.onReroute !== "redact" && decisions.some((d) => d.action === "REROUTE_LOCAL")) {
        throw new RedactionBlockedError(decisions);
      }

      const result = await model.doGenerate({ ...params, prompt });
      return { ...result, content: rehydrateContent(result.content, vault, params.tools) };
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
