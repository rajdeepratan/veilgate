import { expect, test, afterEach } from "vitest";
import { createServer, type Server } from "node:http";
import { createHttpHandler } from "../src/http.js";

let server: Server | undefined;
afterEach(() => {
  server?.close();
  server = undefined;
});

const listen = (handler: (req: never, res: never) => void): Promise<string> =>
  new Promise((resolve) => {
    server = createServer(handler);
    server.listen(0, () => {
      const addr = server!.address();
      resolve(`http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`);
    });
  });

test("benign POST returns 200 with re-hydrated text", async () => {
  const url = await listen(createHttpHandler({ forward: async (p) => ({ text: `ok: ${p}` }) }));
  const res = await fetch(url, {
    method: "POST",
    body: JSON.stringify("My name is Alice Johnson."),
  });
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.status).toBe("forwarded");
  expect(body.text).toContain("Alice Johnson");
});

test("credentials POST returns 403 with reason policy_block", async () => {
  const url = await listen(createHttpHandler({ forward: async () => ({ text: "should not happen" }) }));
  const res = await fetch(url, {
    method: "POST",
    body: JSON.stringify("the admin password is hunter2"),
  });
  expect(res.status).toBe(403);
  const body = await res.json();
  expect(body.reason).toBe("policy_block");
});

test("malformed JSON body returns 500", async () => {
  const url = await listen(createHttpHandler({ forward: async () => ({ text: "x" }) }));
  const res = await fetch(url, { method: "POST", body: "{not json" });
  expect(res.status).toBe(500);
});

test("rejects an over-sized body with 413", async () => {
  const url = await listen(
    createHttpHandler({ forward: async () => ({ text: "x" }) }, { maxBodyBytes: 16 }),
  );
  const res = await fetch(url, { method: "POST", body: JSON.stringify("x".repeat(100)) });
  expect(res.status).toBe(413);
});
