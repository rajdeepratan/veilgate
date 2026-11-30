import { redact, rehydrate } from "veilgate";
import type {
  Decision,
  JevClient,
  JevConfig,
  Mode,
  Payload,
  Policy,
} from "veilgate";

/** A response from an upstream model. `text` is re-hydrated on the forward path. */
export interface UpstreamResponse {
  text: string;
  raw?: unknown;
}

/** An injected destination: cloud (`forward`) or local (`reroute`). */
export type UpstreamHandler = (payload: Payload) => Promise<UpstreamResponse> | UpstreamResponse;

export interface GatewayOptions {
  /** Cloud destination — receives the REDACTED payload. Required. */
  forward: UpstreamHandler;
  /** Local/trusted destination — receives the ORIGINAL payload. Omit to fail closed on REROUTE. */
  reroute?: UpstreamHandler;
  policy?: Policy;
  mode?: Mode;
  jev?: Partial<JevConfig>;
  /** Inject a Jev client for live mode (verified integration or test double). */
  client?: JevClient;
}

export type GatewayStatus = "forwarded" | "rerouted";

export interface GatewayResult {
  status: GatewayStatus;
  /** Re-hydrated response text (forward path) or the local model's text (reroute path). */
  text: string;
  decisions: Decision[];
  raw?: unknown;
}

export type BlockReason = "policy_block" | "reroute_unavailable";

/** Thrown when a request is refused: a BLOCK decision, or a REROUTE with no handler (fail closed). */
export class GatewayBlockedError extends Error {
  readonly reason: BlockReason;
  readonly decisions: Decision[];
  constructor(reason: BlockReason, decisions: Decision[]) {
    super(`request blocked: ${reason}`);
    this.name = "GatewayBlockedError";
    this.reason = reason;
    this.decisions = decisions;
  }
}

/**
 * Redact a payload and route the request: BLOCK → throw; else any REROUTE_LOCAL → `reroute` the
 * original payload (or fail closed); else `forward` the redacted output and re-hydrate the response.
 * Precedence: BLOCK > REROUTE_LOCAL > FORWARD.
 */
export async function runGateway(
  payload: Payload,
  options: GatewayOptions,
): Promise<GatewayResult> {
  const result = await redact(payload, {
    policy: options.policy,
    mode: options.mode,
    jev: options.jev,
    client: options.client,
  });

  if (result.blocked) {
    throw new GatewayBlockedError("policy_block", result.decisions);
  }

  const needsReroute = result.decisions.some((d) => d.action === "REROUTE_LOCAL");
  if (needsReroute) {
    if (!options.reroute) {
      throw new GatewayBlockedError("reroute_unavailable", result.decisions);
    }
    const local = await options.reroute(payload);
    return { status: "rerouted", text: local.text, raw: local.raw, decisions: result.decisions };
  }

  const upstream = await options.forward(result.output);
  return {
    status: "forwarded",
    text: rehydrate(upstream.text, result.vault),
    raw: upstream.raw,
    decisions: result.decisions,
  };
}
