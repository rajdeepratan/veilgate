import type { DetectorName } from "../types.js";

/**
 * Deterministic offline fixtures for `mode: "mock"`. Each fixture contributes calibrated-
 * looking probabilities to the detectors it matches; `evaluateMock` merges contributions by
 * max and derives `sensitivity_severity`. These let the whole pipeline be tested with no API
 * key. They are a stand-in for Jev, not a reimplementation of it.
 */
export interface Fixture {
  match: RegExp;
  contributes: Partial<Record<DetectorName, number>>;
}

export const FIXTURES: Fixture[] = [
  // Direct PII — explicit self-identification, addresses, contact handles.
  {
    match: /\b(my name is|i am|i'm|named|full name|contact me|my email|my phone|lives? at|home address|social security|ssn)\b/i,
    contributes: { direct_pii: 0.9 },
  },
  {
    match: /\b\d{1,5}\s+\w+(\s+\w+)?\s+(st|street|ave|avenue|rd|road|blvd|boulevard|lane|ln|drive|dr)\b/i,
    contributes: { direct_pii: 0.88 },
  },
  // A pair of capitalised words reads as a personal name (e.g. "Alice Johnson").
  {
    match: /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/,
    contributes: { direct_pii: 0.82 },
  },
  // Contextual quasi-identifiers — role + movement/time that re-identify an individual.
  {
    match: /\b(vp|vice president|director|head of|manager|chief \w+ officer|the \w+ of \w+)\b/i,
    contributes: { contextual_quasi_identifier: 0.72 },
  },
  {
    match: /\b(moved to|relocated to|transferred to|last (mon|tues|wednes|thurs|fri|satur|sun)day)\b/i,
    contributes: { contextual_quasi_identifier: 0.6 },
  },
  // Credentials & secrets.
  {
    match: /\b(password|passwd|api[ _-]?key|secret|access[ _-]?token|bearer|credential|private key)\b/i,
    contributes: { credentials_or_secrets: 0.95 },
  },
  // Regulated health / financial data.
  {
    match: /\b(diagnos\w*|patient|prescrib\w*|medical record|disease|diabetes|cancer|mrn|blood pressure|insurance claim|account balance|routing number|iban)\b/i,
    contributes: { regulated_health_or_financial: 0.9 },
  },
];

/** The floor probability assigned to a detector no fixture matched. */
export const BASELINE_PROBABILITY = 0.02;
