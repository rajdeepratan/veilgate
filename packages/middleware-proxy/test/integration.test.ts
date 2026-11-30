import { expect, test, afterEach } from "vitest";
import { createServer, type Server } from "node:http";
import { createHttpHandler } from "../src/index.js";
import { PRESETS } from "veilgate-policy";

let server: Server | undefined;
afterEach(() => {
  server?.close();
  server = undefined;
});

test("HIPAA preset blocks health data at the gateway (403)", async () => {
  const handler = createHttpHandler({
    policy: PRESETS["hipaa-safe-harbor"],
    forward: async () => ({ text: "should not happen" }),
  });
  server = createServer(handler);
  const url: string = await new Promise((resolve) =>
    server!.listen(0, () => {
      const addr = server!.address();
      resolve(`http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`);
    }),
  );
  const res = await fetch(url, {
    method: "POST",
    body: JSON.stringify("the patient was diagnosed with diabetes"),
  });
  expect(res.status).toBe(403);
  expect((await res.json()).reason).toBe("policy_block");
});
