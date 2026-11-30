import type { IncomingMessage, ServerResponse } from "node:http";
import type { Payload } from "veilgate";
import { GatewayBlockedError, runGateway, type GatewayOptions } from "./gateway.js";

export type HttpHandler = (req: IncomingMessage, res: ServerResponse) => void;

export interface HttpHandlerOptions {
  /** Maximum request body size in bytes; larger bodies get a 413. Default 1 MiB. */
  maxBodyBytes?: number;
}

const DEFAULT_MAX_BODY_BYTES = 1_048_576; // 1 MiB

/** Thrown when a request body exceeds `maxBodyBytes`. */
class BodyTooLargeError extends Error {}

/**
 * A Node `http`-compatible request handler (also works under Express/Fastify). It reads the JSON
 * request body as the payload (capped at `maxBodyBytes`), runs the gateway, and writes the JSON
 * result — 403 on a block, 413 on an over-sized body, 500 on any other error. It never throws out
 * of the callback.
 */
export function createHttpHandler(
  options: GatewayOptions,
  httpOptions: HttpHandlerOptions = {},
): HttpHandler {
  const maxBodyBytes = httpOptions.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  return (req, res) => {
    void handle(req, res, options, maxBodyBytes);
  };
}

async function handle(
  req: IncomingMessage,
  res: ServerResponse,
  options: GatewayOptions,
  maxBodyBytes: number,
): Promise<void> {
  try {
    const payload = (await readJson(req, maxBodyBytes)) as Payload;
    const result = await runGateway(payload, options);
    send(res, 200, result);
  } catch (error) {
    if (error instanceof GatewayBlockedError) {
      send(res, 403, { error: "blocked", reason: error.reason, decisions: error.decisions });
    } else if (error instanceof BodyTooLargeError) {
      send(res, 413, { error: "payload_too_large", maxBodyBytes });
    } else {
      send(res, 500, { error: "internal", message: (error as Error).message });
    }
  }
}

function readJson(req: IncomingMessage, maxBodyBytes: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    req.on("data", (chunk: Buffer) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxBodyBytes) {
        // Stop reading but leave the socket open so the handler can still send a 413.
        settled = true;
        req.pause();
        reject(new BodyTooLargeError());
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      if (size === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}
