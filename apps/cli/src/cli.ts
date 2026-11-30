import { parseArgs } from "node:util";
import { redact } from "veilgate";
import type { Mode } from "veilgate";
import { getPreset } from "veilgate-policy";
import { parseDataset, runBench } from "./bench.js";
import { formatBenchReport, formatRedactReport, type RedactReport } from "./report.js";

/** Injected I/O so `runCli` is deterministic and testable (the bin wires the real streams/fs). */
export interface CliIo {
  stdout: (s: string) => void;
  stderr: (s: string) => void;
  readStdin: () => Promise<string>;
  readFile: (path: string) => Promise<string>;
}

const USAGE = `usage: veilgate <command> [options]

commands:
  redact [text]        redact TEXT (or stdin when omitted) and print the result
  bench  <file.jsonl>  benchmark a policy against a labeled dataset

options:
  --policy <name>   balanced | gdpr-strict | hipaa-safe-harbor | soc2-secrets  (default: balanced)
  --mode <mode>     mock | live  (default: mock)
  --json            emit JSON instead of a human-readable report`;

export async function runCli(argv: string[], io: CliIo): Promise<number> {
  let positionals: string[];
  let values: { policy?: string; mode?: string; json?: boolean };
  try {
    const parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        policy: { type: "string", default: "balanced" },
        mode: { type: "string", default: "mock" },
        json: { type: "boolean", default: false },
      },
    });
    positionals = parsed.positionals;
    values = parsed.values;
  } catch (error) {
    io.stderr((error as Error).message);
    io.stderr(USAGE);
    return 1;
  }

  const command = positionals[0];
  const policyName = values.policy ?? "balanced";
  const mode: Mode = values.mode === "live" ? "live" : "mock";
  const asJson = values.json === true;

  try {
    if (command === "redact") {
      const policy = getPreset(policyName);
      const text = positionals[1] ?? (await io.readStdin());
      const result = await redact(text, { policy, mode });
      const report: RedactReport = {
        output: result.output,
        blocked: result.blocked,
        decisions: result.decisions,
        stats: result.stats,
      };
      io.stdout(asJson ? JSON.stringify(report, null, 2) : formatRedactReport(report));
      return 0;
    }

    if (command === "bench") {
      const file = positionals[1];
      if (file === undefined) {
        io.stderr("bench: missing dataset file");
        io.stderr(USAGE);
        return 1;
      }
      const policy = getPreset(policyName);
      const records = parseDataset(await io.readFile(file));
      const report = await runBench(records, { policy, policyName, mode });
      io.stdout(asJson ? JSON.stringify(report, null, 2) : formatBenchReport(report));
      return 0;
    }

    io.stderr(command === undefined ? "no command given" : `unknown command: ${command}`);
    io.stderr(USAGE);
    return 1;
  } catch (error) {
    io.stderr((error as Error).message);
    return 1;
  }
}
