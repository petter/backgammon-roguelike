import type { Metrics } from "./browser.ts";
import { type Scenario, SCENARIOS } from "./play.ts";
import type { Results } from "./run.ts";

/** The metrics worth a column, with how each is written. */
const COLUMNS: Array<{ key: keyof Metrics; title: string; digits: number }> = [
  { key: "wakeups", title: "wake-ups/s", digits: 1 },
  { key: "rendered", title: "3D frames/s", digits: 1 },
  { key: "shadowPasses", title: "shadow passes/s", digits: 1 },
  { key: "drawCalls", title: "draw calls/s", digits: 0 },
  { key: "kiloTriangles", title: "k triangles/s", digits: 0 },
  { key: "megapixels", title: "Mpx/s", digits: 1 },
  { key: "mainThread", title: "main thread %", digits: 1 },
  { key: "gpuProcess", title: "GPU process %", digits: 1 },
  { key: "allocated", title: "garbage kB/s", digits: 1 },
  { key: "gap95", title: "frame gap p95 ms", digits: 1 },
  { key: "longestTask", title: "longest task ms", digits: 0 },
];

const names = Object.keys(SCENARIOS) as Scenario[];
const row = (cells: string[]) => `| ${cells.join(" | ")} |`;

function setup(results: Results): string {
  const { phone, machine } = results;
  return [
    `Phone emulated: ${phone.width}x${phone.height} at ${phone.scale}x, main thread slowed ${phone.cpuSlowdown}x.`,
    `Measured on ${machine.cpu}, ${machine.graphics}, Chrome ${machine.chrome}.`,
    `Middle value of ${results.runs} runs.`,
  ].join(" ");
}

/** One build's numbers, a scenario per row. */
export function resultTable(results: Results): string {
  return [
    `### ${results.label} (${results.commit})`,
    "",
    setup(results),
    "",
    row(["scenario", ...COLUMNS.map((column) => column.title)]),
    row(["---", ...COLUMNS.map(() => "---:")]),
    ...names.map((name) =>
      row([
        name,
        ...COLUMNS.map((column) => results.scenarios[name][column.key].toFixed(column.digits)),
      ]),
    ),
    "",
    ...names.map((name) => `- **${name}**: ${SCENARIOS[name]}`),
  ].join("\n");
}

/** How many times less: "12.0x" better, or worse when it went up. */
function change(before: number, after: number): string {
  if (before === after) return "same";
  if (after === 0) return "gone";
  if (before === 0) return "new";
  const ratio = before / after;
  return ratio >= 1 ? `${ratio.toFixed(1)}x less` : `${(1 / ratio).toFixed(1)}x more`;
}

/** Two builds side by side: a table per scenario, a metric per row. */
export function compareTable(before: Results, after: Results): string {
  const lines = [
    `## ${before.label} (${before.commit}) → ${after.label} (${after.commit})`,
    "",
    setup(after),
  ];
  for (const name of names) {
    lines.push(
      "",
      `### ${name}: ${SCENARIOS[name]}`,
      "",
      row(["metric", before.label, after.label, "change"]),
      row(["---", "---:", "---:", "---:"]),
      ...COLUMNS.map((column) => {
        const was = before.scenarios[name][column.key];
        const is = after.scenarios[name][column.key];
        return row([
          column.title,
          was.toFixed(column.digits),
          is.toFixed(column.digits),
          change(Number(was.toFixed(column.digits)), Number(is.toFixed(column.digits))),
        ]);
      }),
    );
  }
  return lines.join("\n");
}
