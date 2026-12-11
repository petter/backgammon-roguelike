import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { dirname } from "node:path";
import { parseArgs } from "node:util";

import { CPU_SLOWDOWN, type Metrics, open, PHONE, serve } from "./browser.ts";
import { BUDGETS } from "./budgets.ts";
import { play, type Scenario, SCENARIOS, SEED } from "./play.ts";
import { compareTable, resultTable } from "./report.ts";

/** One measured build: what `pnpm perf` writes, and what a later run is compared against. */
export interface Results {
  label: string;
  commit: string;
  date: string;
  machine: { cpu: string; chrome: string; graphics: string };
  phone: typeof PHONE & { cpuSlowdown: number };
  runs: number;
  /** For each scenario, the middle value of every metric over the runs. */
  scenarios: Record<Scenario, Metrics>;
}

const { values: options } = parseArgs({
  options: {
    /** A name for this build in the tables, such as "baseline". */
    label: { type: "string", default: "now" },
    /** How many times the game is played through; the middle value of each metric is kept. */
    runs: { type: "string", default: "3" },
    /** The built game to measure. */
    dist: { type: "string", default: "dist" },
    /** The commit that build was made from, when it is not the one checked out. */
    commit: { type: "string" },
    /** Where to write the results as JSON. */
    out: { type: "string" },
    /** Earlier results to set these beside. */
    compare: { type: "string" },
    /** Measure nothing: set the results in this file beside those of `--compare`. */
    show: { type: "string" },
    /** Fail if a budget in `budgets.ts` is broken. */
    check: { type: "boolean", default: false },
    /** A folder for a picture of the page at the end of each scenario, from the first run. */
    shots: { type: "string" },
    port: { type: "string", default: "4319" },
  },
});

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function middle(runs: Metrics[]): Metrics {
  const first = runs[0];
  if (!first) throw new Error("Nothing was measured");
  const keys = Object.keys(first) as Array<keyof Metrics>;
  return Object.fromEntries(
    keys.map((key) => [key, median(runs.map((run) => run[key]))]),
  ) as unknown as Metrics;
}

if (options.shots) mkdirSync(options.shots, { recursive: true });
if (options.show) {
  const shown = JSON.parse(readFileSync(options.show, "utf8")) as Results;
  const beside = options.compare
    ? (JSON.parse(readFileSync(options.compare, "utf8")) as Results)
    : null;
  console.log(beside ? compareTable(beside, shown) : resultTable(shown));
  process.exit(0);
}

const port = Number(options.port);
const url = `http://127.0.0.1:${port}`;
const server = await serve(options.dist, port);
const played: Array<Record<Scenario, Metrics>> = [];
let chrome = "";
let graphics = "";
try {
  for (let run = 0; run < Number(options.runs); run++) {
    const session = await open(url, SEED);
    ({ chrome, graphics } = session);
    try {
      played.push(await play(session, url, run === 0 ? options.shots : undefined));
    } finally {
      await session.close();
    }
    console.error(`Run ${run + 1} of ${options.runs} done`);
  }
} finally {
  server.kill();
}

const names = Object.keys(SCENARIOS) as Scenario[];
const results: Results = {
  label: options.label,
  commit:
    options.commit ??
    execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim(),
  date: new Date().toISOString(),
  machine: { cpu: cpus()[0]?.model ?? "unknown", chrome, graphics },
  phone: { ...PHONE, cpuSlowdown: CPU_SLOWDOWN },
  runs: played.length,
  scenarios: Object.fromEntries(
    names.map((name) => [name, middle(played.map((run) => run[name]))]),
  ) as Record<Scenario, Metrics>,
};

if (options.out) {
  mkdirSync(dirname(options.out), { recursive: true });
  writeFileSync(options.out, `${JSON.stringify(results, null, 2)}\n`);
}

if (options.compare) {
  const before = JSON.parse(readFileSync(options.compare, "utf8")) as Results;
  console.log(compareTable(before, results));
} else {
  console.log(resultTable(results));
}

if (options.check) {
  const broken = names.flatMap((name) =>
    Object.entries(BUDGETS[name]).flatMap(([metric, most]) => {
      const got = results.scenarios[name][metric as keyof Metrics];
      return got > most ? [`${name}: ${metric} is ${got.toFixed(1)}, budget ${most}`] : [];
    }),
  );
  if (broken.length > 0) {
    console.error(`\nOver budget:\n${broken.map((line) => `  ${line}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    console.error("\nWithin every budget.");
  }
}
