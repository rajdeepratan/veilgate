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
  expect(r.text).toContain("Alice Johnson"); // user sees re-hydrated text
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
