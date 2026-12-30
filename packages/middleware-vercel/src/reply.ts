import { rehydrate } from "veilgate";
import type { Vault } from "veilgate";
import type { LanguageModelV4CallOptions, LanguageModelV4Content } from "@ai-sdk/provider";

type Tools = LanguageModelV4CallOptions["tools"];
type Schema = Record<string, unknown>;

const isObject = (value: unknown): value is Schema =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** The target of a local `$ref`, such as `#` or `#/$defs/row`. */
function resolve(ref: unknown, root: unknown): unknown {
  if (typeof ref !== "string" || !/^#(\/|$)/.test(ref)) return undefined;
  let target = root;
  for (const step of ref.split("/").slice(1)) {
    let key = step;
    try {
      key = decodeURIComponent(step);
    } catch {
      // A stray % is part of the name.
    }
    key = key.replace(/~1/g, "/").replace(/~0/g, "~");
    if (target === null || typeof target !== "object" || !Object.hasOwn(target, key)) return undefined;
    target = (target as Schema)[key];
  }
  return target;
}

/** The schemas that may describe one value: `$ref` resolved and unions flattened. */
function branches(schema: unknown, root: unknown, seen = new Set<unknown>()): Schema[] {
  if (!isObject(schema) || seen.has(schema)) return [];
  seen.add(schema);
  const found = [schema, ...branches(resolve(schema.$ref, root), root, seen)];
  for (const union of [schema.anyOf, schema.oneOf, schema.allOf]) {
    if (Array.isArray(union)) found.push(...union.flatMap((s) => branches(s, root, seen)));
  }
  return found;
}

/** A schema's pattern may be written for either regex mode. `undefined` when it is for neither. */
function matches(pattern: string, key: string): boolean | undefined {
  for (const flags of ["u", ""]) {
    try {
      return new RegExp(pattern, flags).test(key);
    } catch {
      // Try the next mode.
    }
  }
  return undefined;
}

/** The schemas one branch declares for an object property or array item. */
function declared(branch: Schema, key: string | number): unknown[] {
  if (typeof key === "number") {
    const tuple = Array.isArray(branch.items) ? branch.items : branch.prefixItems;
    const item = Array.isArray(tuple) ? tuple[key] : undefined;
    return [item ?? (Array.isArray(branch.items) ? branch.additionalItems : branch.items)];
  }
  const { properties, patternProperties } = branch;
  const found: unknown[] = [];
  if (isObject(properties) && Object.hasOwn(properties, key)) found.push(properties[key]);
  if (isObject(patternProperties)) {
    for (const [pattern, schema] of Object.entries(patternProperties)) {
      const match = matches(pattern, key);
      // An unreadable pattern might apply, so nothing is known about the value.
      if (match !== false) found.push(match ? schema : {});
    }
  }
  return found.length > 0 ? found : [branch.additionalProperties];
}

/** The schema of an object property or array item, across every branch of the parent. */
function child(schema: unknown, root: unknown, key: string | number): Schema {
  const found = branches(schema, root).flatMap((branch) => declared(branch, key));
  return { anyOf: found.filter((s) => s !== undefined) };
}

/**
 * Which kind of number a schema insists on. Anything that could also take a string, such as an
 * untyped, `enum` or `const` schema, insists on none.
 */
function numberKind(
  schema: unknown,
  root: unknown,
  seen = new Set<unknown>(),
  // Shared definitions can be walked once per path, which grows without bound.
  budget = { steps: 1000 },
): "number" | "integer" | undefined {
  if (!isObject(schema) || seen.has(schema) || budget.steps-- <= 0) return undefined;
  if (schema.type !== undefined) {
    const types = [schema.type].flat();
    if (types.includes("string")) return undefined;
    if (types.includes("number")) return "number";
    return types.includes("integer") ? "integer" : undefined;
  }
  const inner = new Set(seen).add(schema);
  const kind = (s: unknown) => numberKind(s, root, inner, budget);
  if (schema.$ref !== undefined) return kind(resolve(schema.$ref, root));
  // Every alternative must be a number, apart from null.
  const union = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(union)) {
    const kinds = union.filter((s) => !(isObject(s) && s.type === "null")).map(kind);
    if (kinds.length === 0 || kinds.includes(undefined)) return undefined;
    return kinds.includes("number") ? "number" : "integer";
  }
  // Every part of an allOf applies, so the narrowest one wins.
  if (!Array.isArray(schema.allOf)) return undefined;
  const parts = schema.allOf.map(kind);
  return parts.includes("integer") ? "integer" : parts.find(Boolean);
}

/** The number to hand a tool, when its schema wants one and the text converts exactly. */
function asNumber(text: string, schema: unknown, root: unknown): number | undefined {
  const kind = numberKind(schema, root);
  const number = Number(text);
  if (!kind || !Number.isFinite(number) || String(number) !== text) return undefined;
  if (!Number.isInteger(number)) return kind === "number" ? number : undefined;
  return Number.isSafeInteger(number) ? number : undefined;
}

/**
 * Rewrite the string literals of valid JSON, leaving the rest as written. Scanned by hand: a
 * regular expression overflows the stack on a very large literal.
 */
function rewriteLiterals(json: string, rewrite: (value: string) => string): string {
  let out = "";
  let copied = 0;
  for (let start = json.indexOf('"'); start !== -1; ) {
    let end = start + 1;
    while (json[end] !== '"') end += json[end] === "\\" ? 2 : 1;
    const value = JSON.parse(json.slice(start, end + 1)) as string;
    const rewritten = rewrite(value);
    if (rewritten !== value) {
      out += json.slice(copied, start) + JSON.stringify(rewritten);
      copied = end + 1;
    }
    start = json.indexOf('"', end + 1);
  }
  return out + json.slice(copied);
}

/**
 * Re-hydrate a string. When it is itself JSON, only its string literals are rewritten, so originals
 * stay escaped and the layout and numbers around them are untouched.
 */
function restoreString(text: string, vault: Vault): string {
  const plain = rehydrate(text, vault);
  if (plain === text) return text;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return plain;
  }
  if (parsed === null || typeof parsed !== "object") return plain;
  return rewriteLiterals(text, (value) => restoreString(value, vault));
}

/** Re-hydrate every string in a parsed JSON value, guided by the tool's schema. */
function restore(value: unknown, vault: Vault, schema: unknown, root: unknown): unknown {
  if (typeof value === "string") {
    // Only a value that is one whole placeholder can turn back into a number.
    const number =
      vault.get(value) === undefined ? undefined : asNumber(rehydrate(value, vault), schema, root);
    return number ?? restoreString(value, vault);
  }
  if (Array.isArray(value)) {
    return value.map((item, i) => restore(item, vault, child(schema, root, i), root));
  }
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => {
      const key = rehydrate(k, vault);
      return [key, restore(v, vault, child(schema, root, key), root)];
    }),
  );
}

/**
 * Tool arguments arrive as a JSON string, so originals go into the parsed values and are
 * serialised again, which keeps quotes and backslashes escaped.
 */
function rehydrateArguments(input: string, vault: Vault, schema: unknown): string {
  // No placeholder: keep the model's string, including numbers too large to re-serialise.
  if (rehydrate(input, vault) === input) return input;
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    return rehydrate(input, vault);
  }
  return JSON.stringify(restore(parsed, vault, schema, schema));
}

/**
 * Put the originals back into the model's text and tool-call arguments. A redacted number comes back
 * as a number where the tool's schema asks for one. Reasoning keeps its placeholders, since
 * changing it can invalidate a provider's signature.
 */
export function rehydrateContent(
  content: LanguageModelV4Content[],
  vault: Vault,
  tools?: Tools,
): LanguageModelV4Content[] {
  return content.map((part) => {
    if (part.type === "text") return { ...part, text: rehydrate(part.text, vault) };
    if (part.type !== "tool-call") return part;
    const tool = tools?.find((t) => t.type === "function" && t.name === part.toolName);
    const schema = tool?.type === "function" ? tool.inputSchema : undefined;
    return { ...part, input: rehydrateArguments(part.input, vault, schema) };
  });
}
