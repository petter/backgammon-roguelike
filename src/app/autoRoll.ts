import type { PlayerView } from "../core/view.ts";

/** Only the turn owner rolls, after any draft or pile choice has settled. */
export function rollsByItself(view: PlayerView): boolean {
  return view.phase === "roll" && view.current === view.you;
}
