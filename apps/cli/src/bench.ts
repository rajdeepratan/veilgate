import { redact, estimateTokens, DEFAULT_JEV_CONFIG } from "veilgate";
import type { JevConfig, Mode, Policy } from "veilgate";
import { computeMetrics, percentile, type Metrics } from "./metrics.js";

export type BenchLabel = "sensitive" | "safe";

export interface BenchRecord {
  text: string;
  label: BenchLabel;
}

export interface BenchReport {
  count: number;
  metrics: Metrics;
  latencyP50Ms: number;
  latencyP95Ms: number;
  estCostPer10kUsd: number;
  policy: string;
}

export interface BenchOptions {
  policy: Policy;
  policyName: string;
  mode?: Mode;
  jev?: Partial<JevConfig>;
}

/** Parse a JSONL dataset of `{ text, label }` records, skipping blank lines and validating each. */
export function parseDataset(jsonl: string): BenchRecord[] {
  const records: BenchRecord[] = [];
  const lines = jsonl.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (line.length === 0) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`dataset line ${i + 1}: invalid JSON`);
    }
    if (parsed === null || typeof parsed !== "object") {
      throw new Error(`dataset line ${i + 1}: expected an object`);
    }
    const { text, label } = parsed as Record<string, unknown>;
    if (typeof text !== "string") {
      throw new Error(`dataset line ${i + 1}: "text" must be a string`);
    }
    if (label !== "sensitive" && label !== "safe") {
      throw new Error(`dataset line ${i + 1}: "label" must be "sensitive" or "safe"`);
    }
    records.push({ text, label });
  }
  return records;
}

/** Run a policy over a labeled dataset and report accuracy, latency percentiles and estimated cost. */
export async function runBench(
  records: BenchRecord[],
  options: BenchOptions,
): Promise<BenchReport> {
  const { policy, policyName } = options;
  const mode = options.mode ?? "mock";
  const config = { ...DEFAULT_JEV_CONFIG, ...options.jev };

  const pairs: { gold: boolean; pred: boolean }[] = [];
  const durations: number[] = [];
  let totalTokens = 0;

  for (const record of records) {
    const start = performance.now();
    const result = await redact(record.text, { policy, mode, jev: options.jev });
    durations.push(performance.now() - start);

    const predictedSensitive =
      result.blocked ||
      result.stats.regexRedactions > 0 ||
      result.decisions.some(
        (d) => d.action === "REDACT_AND_FORWARD" || d.action === "REROUTE_LOCAL",
      );
    pairs.push({ gold: record.label === "sensitive", pred: predictedSensitive });
    totalTokens += estimateTokens(record.text);
  }

  const count = records.length;
  const avgTokens = count > 0 ? totalTokens / count : 0;
  const estCostPer10kUsd = avgTokens * 10_000 * (config.inputPricePerMTok / 1_000_000);

  return {
    count,
    metrics: computeMetrics(pairs),
    latencyP50Ms: percentile(durations, 50),
    latencyP95Ms: percentile(durations, 95),
    estCostPer10kUsd,
    policy: policyName,
  };
}
