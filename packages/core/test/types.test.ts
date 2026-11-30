import { expect, test } from "vitest";
import { ACTION_PRIORITY } from "../src/types.js";

test("action priority orders BLOCK highest, ALLOW lowest", () => {
  expect(ACTION_PRIORITY.BLOCK).toBeGreaterThan(ACTION_PRIORITY.REDACT_AND_FORWARD);
  expect(ACTION_PRIORITY.REDACT_AND_FORWARD).toBeGreaterThan(ACTION_PRIORITY.REROUTE_LOCAL);
  expect(ACTION_PRIORITY.REROUTE_LOCAL).toBeGreaterThan(ACTION_PRIORITY.ALLOW);
});
