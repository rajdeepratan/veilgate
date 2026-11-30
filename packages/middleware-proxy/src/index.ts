/**
 * veilgate-proxy — a framework-agnostic PII/DLP redaction gateway for
 * veilgate, plus a dependency-free Node HTTP handler.
 *
 * `runGateway` redacts a payload and routes the request (BLOCK > REROUTE_LOCAL > FORWARD): the cloud
 * `forward` handler receives the redacted payload and its response is re-hydrated; the local
 * `reroute` handler receives the original payload. `createHttpHandler` runs it over Node `http`.
 */
export const VERSION = "0.1.0";

export { runGateway, GatewayBlockedError } from "./gateway.js";
export type {
  GatewayOptions,
  GatewayResult,
  GatewayStatus,
  UpstreamResponse,
  UpstreamHandler,
  BlockReason,
} from "./gateway.js";
export { createHttpHandler } from "./http.js";
export type { HttpHandler } from "./http.js";
