import type { Metrics } from "./browser.ts";
import type { Scenario } from "./play.ts";

/**
 * The most each scenario may cost, for `pnpm perf:check`. Only counts of work asked of the
 * browser are held to a budget: they come out the same on a laptop and in CI, where
 * timings do not.
 */
const STILL = { wakeups: 2, rendered: 1, shadowPasses: 1, allocated: 50 };

export const BUDGETS: Record<Scenario, Partial<Record<keyof Metrics, number>>> = {
  // Nothing moves in these three, so nothing may be drawn, and the page may not even wake
  // up for a frame. The little that is allowed is for a stray frame as the state settles.
  menu: STILL,
  pick: STILL,
  rest: STILL,
  // A throw is drawn at the display's full rate, with shadows, for as long as the dice are
  // in the air; the rest of this stretch is waiting and glowing hints.
  roll: { rendered: 50, shadowPasses: 38 },
  // Hints pulse at thirty frames a second, and cast no shadows.
  turn: { rendered: 33, shadowPasses: 1 },
  // A checker's hop is half a second at the full rate; the hints glow for the rest.
  move: { rendered: 45, shadowPasses: 20 },
};
