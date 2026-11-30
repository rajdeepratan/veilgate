#!/usr/bin/env node
/**
 * Veilgate — a PERSISTENT mock-mode proxy you can curl.
 *
 *   Run:  pnpm serve      (then curl it from another terminal)
 *
 * Unlike examples/demo.mjs (which runs once and exits), this stays up on a fixed port
 * until you Ctrl-C. Mock mode: no API key, no network to Jev. The "model" here is a
 * stand-in that echoes back whatever it received so you can see re-hydration.
 */
import { createServer } from "node:http";
import { createHttpHandler } from "../packages/middleware-proxy/dist/index.js";

const PORT = Number(process.env.PORT ?? 8787);

const show = (payload) => (typeof payload === "string" ? payload : JSON.stringify(payload));

const handler = createHttpHandler({
  // The cloud model receives the REDACTED payload. We log exactly what leaves the boundary so you
  // can see it, and return a plain reply (not an echo) to avoid confusing it with re-hydration.
  forward: async (redacted) => {
    console.log("  → sent to cloud model (redacted):", show(redacted));
    return { text: "Thanks — your message was processed." };
  },
  // A REROUTE_LOCAL decision sends the ORIGINAL to a trusted local model instead.
  reroute: async (original) => {
    console.log("  → rerouted to LOCAL model (original):", show(original));
    return { text: "Handled locally." };
  },
});

createServer(handler).listen(PORT, () => {
  console.log(`veilgate proxy (mock mode) listening on http://127.0.0.1:${PORT}`);
  console.log("\nTry these from another terminal:\n");
  console.log(`  curl -sX POST http://127.0.0.1:${PORT} -d '"The service restarted at 02:00 UTC."'`);
  console.log(`  curl -sX POST http://127.0.0.1:${PORT} -d '"email Alice Johnson, ssn 123-45-6789"'`);
  console.log(`  curl -sX POST http://127.0.0.1:${PORT} -d '"the admin password is hunter2"'   # -> 403 blocked`);
  console.log("\nThe POST body is the payload (a JSON string, or a chat array). Ctrl-C to stop.");
});
