import type { Decision, Payload, RedactStats } from "veilgate";
import type { BenchReport } from "./bench.js";

/** A JSON-serializable view of a `redact()` result (the Vault is intentionally omitted). */
export interface RedactReport {
  output: Payload;
  blocked: boolean;
  decisions: Decision[];
  stats: RedactStats;
}

export function formatRedactReport(report: RedactReport): string {
  const s = report.stats;
  const output =
    typeof report.output === "string" ? report.output : JSON.stringify(report.output);
  return [
    report.blocked ? "status: BLOCKED (do not forward)" : "status: OK",
    "",
    output,
    "",
    `spans=${s.spans} regex=${s.regexRedactions} jevSpans=${s.jevSpans} jevCalls=${s.jevCalls}`,
    `actions ALLOW=${s.actions.ALLOW} REDACT=${s.actions.REDACT_AND_FORWARD} REROUTE=${s.actions.REROUTE_LOCAL} BLOCK=${s.actions.BLOCK}`,
  ].join("\n");
}

export function formatBenchReport(report: BenchReport): string {
  const m = report.metrics;
  return [
    `policy ${report.policy}   n=${report.count}`,
    `precision ${m.precision.toFixed(2)}  recall ${m.recall.toFixed(2)}  f1 ${m.f1.toFixed(2)}`,
    `confusion tp=${m.tp} fp=${m.fp} fn=${m.fn} tn=${m.tn}`,
    `latency   p50 ${report.latencyP50Ms.toFixed(2)}ms  p95 ${report.latencyP95Ms.toFixed(2)}ms`,
    `est cost  $${report.estCostPer10kUsd.toFixed(4)} / 10k reqs`,
  ].join("\n");
}
