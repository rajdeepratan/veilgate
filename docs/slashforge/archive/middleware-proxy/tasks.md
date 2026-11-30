# jev-redact proxy/gateway middleware — Tasks

Execution: task-by-task TDD (red → green). No git (carried decision); commit steps N/A. One Phase 6
verify + Phase 7 review at the end.

---

## Task 1: Scaffold middleware-proxy package
Files: create `packages/middleware-proxy/{package.json,tsconfig.json,tsup.config.ts,vitest.config.ts}`,
`src/index.ts` (temp `export const VERSION = "0.1.0";`), `test/smoke.test.ts`.
Produces: a buildable/testable `@typesafe-ai/jev-redact-proxy` package.

- [x] Step 1: write `test/smoke.test.ts` asserting `VERSION === "0.1.0"`.
- [x] Step 2: `pnpm -C packages/middleware-proxy test` → FAILS.
- [x] Step 3: write configs mirroring the other packages. `package.json` name
  `@typesafe-ai/jev-redact-proxy`; deps `{"@typesafe-ai/jev-redact":"workspace:*"}`; devDeps
  `@typesafe-ai/jev-redact-policy:"workspace:*"`, `@types/node`, `tsup`, `typescript`, `vitest`.
- [x] Step 4: `pnpm install`; test → PASSES; build emits `dist/`.
- [~] Step 5: commit — N/A (no git).

## Task 2: runGateway + GatewayBlockedError
Files: create `packages/middleware-proxy/src/gateway.ts`, `test/gateway.test.ts`.
Consumes: `redact`, `rehydrate`, `Payload`, `Policy`, `Mode`, `JevConfig`, `Decision`, `JevClient`
from `@typesafe-ai/jev-redact`.
Produces: `runGateway(payload, options): Promise<GatewayResult>`; `class GatewayBlockedError` with
`reason: "policy_block" | "reroute_unavailable"` and `decisions`; types `GatewayOptions`
(`forward`, `reroute?`, `policy?`, `mode?`, `jev?`, `client?`), `UpstreamResponse` (`{ text; raw? }`),
`GatewayResult` (`{ status: "forwarded"|"rerouted"; text; decisions; raw? }`).

- [x] Step 1: write `test/gateway.test.ts`:
  ```ts
  import { expect, test, vi } from "vitest";
  import { runGateway, GatewayBlockedError } from "../src/gateway.js";

  test("forwards the redacted payload and re-hydrates the response", async () => {
    let sawByCloud = "";
    const forward = async (redacted: unknown) => {
      sawByCloud = redacted as string;
      return { text: `echo: ${redacted}` };
    };
    const r = await runGateway("My name is Alice Johnson.", { forward });
    expect(sawByCloud).toContain("[REDACTED_PII"); // cloud never saw the name
    expect(r.status).toBe("forwarded");
    expect(r.text).toContain("Alice Johnson");      // user sees re-hydrated text
  });

  test("blocks a credentials payload without calling forward", async () => {
    const forward = vi.fn();
    await expect(
      runGateway("the admin password is hunter2", { forward }),
    ).rejects.toBeInstanceOf(GatewayBlockedError);
    expect(forward).not.toHaveBeenCalled();
  });

  test("reroutes sensitive context to local with the ORIGINAL payload", async () => {
    let sawByLocal = "";
    const forward = vi.fn();
    const reroute = async (original: unknown) => {
      sawByLocal = original as string;
      return { text: "local-answer" };
    };
    const r = await runGateway("the VP of Sales who moved to Austin last Tuesday", { forward, reroute });
    expect(r.status).toBe("rerouted");
    expect(sawByLocal).toContain("VP of Sales");
    expect(forward).not.toHaveBeenCalled();
  });

  test("fails closed when reroute is needed but not configured", async () => {
    const forward = vi.fn();
    await expect(
      runGateway("the VP of Sales who moved to Austin last Tuesday", { forward }),
    ).rejects.toMatchObject({ reason: "reroute_unavailable" });
    expect(forward).not.toHaveBeenCalled();
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `gateway.ts`: `redact(payload, { policy, mode, jev, client })`; if
  `result.blocked` throw `GatewayBlockedError("policy_block", decisions)`; else if any decision is
  `REROUTE_LOCAL`, call `reroute(payload)` (original) or throw `("reroute_unavailable", …)`; else
  `forward(result.output)` and return `rehydrate(up.text, result.vault)`.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 3: createHttpHandler
Files: create `packages/middleware-proxy/src/http.ts`, `test/http.test.ts`.
Consumes: `runGateway`, `GatewayBlockedError`, `GatewayOptions` from `gateway.js`; `IncomingMessage`,
`ServerResponse` types from `node:http`.
Produces: `createHttpHandler(options: GatewayOptions): (req, res) => void`.

- [x] Step 1: write `test/http.test.ts`:
  ```ts
  import { expect, test, afterEach } from "vitest";
  import { createServer, type Server } from "node:http";
  import { createHttpHandler } from "../src/http.js";

  let server: Server | undefined;
  afterEach(() => { server?.close(); server = undefined; });

  const listen = (handler: (req: any, res: any) => void): Promise<string> =>
    new Promise((resolve) => {
      server = createServer(handler);
      server.listen(0, () => {
        const addr = server!.address();
        resolve(`http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`);
      });
    });

  test("benign POST returns 200 with re-hydrated text", async () => {
    const url = await listen(createHttpHandler({ forward: async (p) => ({ text: `ok: ${p}` }) }));
    const res = await fetch(url, { method: "POST", body: JSON.stringify("My name is Alice Johnson.") });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("forwarded");
    expect(body.text).toContain("Alice Johnson");
  });

  test("credentials POST returns 403 with reason policy_block", async () => {
    const url = await listen(createHttpHandler({ forward: async () => ({ text: "should not happen" }) }));
    const res = await fetch(url, { method: "POST", body: JSON.stringify("the admin password is hunter2") });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.reason).toBe("policy_block");
  });
  ```
- [x] Step 2: run → FAILS.
- [x] Step 3: implement `http.ts`: handler delegates to an async `handle` that reads the JSON body
  (stream-concatenate + `JSON.parse`, empty → `{}`), runs `runGateway`, and `send`s JSON. Catch
  `GatewayBlockedError` → 403 `{ error, reason, decisions }`; any other error → 500. Never throw out
  of the callback.
- [x] Step 4: run → PASSES.
- [~] Step 5: commit — N/A.

## Task 4: Public surface + preset integration
Files: rewrite `packages/middleware-proxy/src/index.ts`; create `test/integration.test.ts`.
Consumes: everything above; `PRESETS` from `@typesafe-ai/jev-redact-policy`.
Produces: `index.ts` re-exports `runGateway`, `createHttpHandler`, `GatewayBlockedError`, the gateway
types, and `VERSION`.

- [x] Step 1: write `test/integration.test.ts`:
  ```ts
  import { expect, test, afterEach } from "vitest";
  import { createServer, type Server } from "node:http";
  import { createHttpHandler } from "../src/index.js";
  import { PRESETS } from "@typesafe-ai/jev-redact-policy";

  let server: Server | undefined;
  afterEach(() => { server?.close(); server = undefined; });

  test("HIPAA preset blocks health data at the gateway (403)", async () => {
    const handler = createHttpHandler({
      policy: PRESETS["hipaa-safe-harbor"],
      forward: async () => ({ text: "should not happen" }),
    });
    server = createServer(handler);
    const url: string = await new Promise((r) => server!.listen(0, () => {
      const a = server!.address(); r(`http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`);
    }));
    const res = await fetch(url, { method: "POST", body: JSON.stringify("the patient was diagnosed with diabetes") });
    expect(res.status).toBe(403);
    expect((await res.json()).reason).toBe("policy_block");
  });
  ```
- [x] Step 2: run → FAILS (index doesn't export `createHttpHandler`).
- [x] Step 3: rewrite `index.ts` with the re-exports and `VERSION`.
- [x] Step 4: run → PASSES; then full `pnpm -C packages/middleware-proxy test` and `pnpm -r build`.
- [~] Step 5: commit — N/A.
