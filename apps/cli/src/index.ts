/**
 * veilgate-cli — the `veilgate` command-line tool: redact text and benchmark a
 * policy against a labeled dataset. The library exports here let the CLI be embedded or tested.
 */
export const VERSION = "0.1.0";

export { runCli } from "./cli.js";
export type { CliIo } from "./cli.js";
export { computeMetrics, percentile } from "./metrics.js";
export type { Metrics, Confusion } from "./metrics.js";
export { parseDataset, runBench } from "./bench.js";
export type { BenchRecord, BenchReport, BenchOptions, BenchLabel } from "./bench.js";
export { formatRedactReport, formatBenchReport } from "./report.js";
export type { RedactReport } from "./report.js";
