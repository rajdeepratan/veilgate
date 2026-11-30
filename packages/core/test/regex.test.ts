import { expect, test } from "vitest";
import { scanText, luhnValid } from "../src/regex/index.js";

const types = (t: string) => scanText(t).map((m) => m.type);

test("detects AWS access key id", () => {
  expect(types("deploy key AKIAIOSFODNN7EXAMPLE now")).toContain("AWS_KEY");
});

test("detects a GCP API key", () => {
  expect(types("key=AIzaSyB1234567890abcdefghijklmnopqrstuv")).toContain("GCP_KEY");
});

test("detects a JWT", () => {
  const jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-DEF_123";
  expect(types(`token ${jwt}`)).toContain("JWT");
});

test("detects a standard SSN", () => {
  expect(types("ssn 123-45-6789 on file")).toContain("SSN");
});

test("Luhn-valid card matches, Luhn-invalid 16-digit does not", () => {
  expect(luhnValid("4242424242424242")).toBe(true);
  expect(luhnValid("1234567890123456")).toBe(false);
  expect(types("pay with 4242 4242 4242 4242")).toContain("CREDIT_CARD");
  expect(types("ref id 1234 5678 9012 3456")).not.toContain("CREDIT_CARD");
});

test("benign UUID and order id are not flagged", () => {
  expect(scanText("order 550e8400-e29b-41d4-a716-446655440000 #ORD-10294")).toEqual([]);
});

test("returns the matched value and its index", () => {
  const matches = scanText("x AKIAIOSFODNN7EXAMPLE");
  expect(matches[0]!.value).toBe("AKIAIOSFODNN7EXAMPLE");
  expect(matches[0]!.index).toBe(2);
});
