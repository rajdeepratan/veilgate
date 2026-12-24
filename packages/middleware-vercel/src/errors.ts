import type { Decision } from "veilgate";

/** Thrown when the redaction policy blocks a prompt; the wrapped model is never called. */
export class RedactionBlockedError extends Error {
  readonly decisions: Decision[];
  constructor(decisions: Decision[]) {
    super("prompt blocked by redaction policy");
    this.name = "RedactionBlockedError";
    this.decisions = decisions;
  }
}

/** Thrown when a prompt holds content that cannot be inspected, so it cannot be redacted. */
export class UninspectableContentError extends RedactionBlockedError {
  /** The kinds of content that could not be read. Never the content itself. */
  readonly parts: string[];
  constructor(parts: string[]) {
    super([]);
    this.name = "UninspectableContentError";
    this.message = `prompt holds content that cannot be inspected: ${[...new Set(parts)].join(", ")}`;
    this.parts = parts;
  }
}
