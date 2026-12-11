import type { Metrics } from "./browser.ts";
import type { Scenario } from "./play.ts";

/**
 * The most each scenario may cost, for `pnpm perf:check`. Only counts of work asked of the
 * browser are held to a budget: they come out the same on a laptop and in CI, where
 * timings do not.
 */
export const BUDGETS: Record<Scenario, Partial<Record<keyof Metrics, number>>> = {
  menu: {},
  pick: {},
  roll: {},
  turn: {},
  move: {},
  rest: {},
};
