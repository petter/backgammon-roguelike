import { type Move, opponent, pointAt } from "../core/board.ts";
import type { Target, TargetCard } from "../core/targets.ts";
import type { PlayerView } from "../core/view.ts";
import type { BoardHints } from "../render/board.ts";
import { slotPosition } from "../render/layout.ts";

export interface Aim {
  card: TargetCard;
  index: number;
  choices: Target[];
}

type Selection = Move["from"] | null;

/** Build card and normal move highlights from the same board positions. */
export function boardChoices(
  view: PlayerView,
  moves: Move[],
  selected: Selection,
  aim: Aim | null,
): BoardHints {
  const { board, current } = view;
  const moving = aim?.card === "bribe" ? opponent(current) : current;
  const top = (from: Move["from"]) =>
    from === "bar"
      ? slotPosition({ kind: "bar", player: current }, board.bar[current] - 1)
      : slotPosition({ kind: "point", index: from }, pointAt(board, from).count - 1);
  const choices = aim ? aim.choices.map(({ point, to }) => ({ from: point, to })) : moves;
  const legal = choices.filter((m) => m.from === selected);
  const points = [...new Set(legal.flatMap((m) => (typeof m.to === "number" ? [m.to] : [])))];
  const movable = selected === null ? [...new Set(choices.map((m) => m.from))] : [];
  const sources = movable.map((from) => ({ from, at: top(from) }));
  const marked = (indices: Array<number | null>) =>
    indices.flatMap((p) => (p === null ? [] : [top(p)]));
  return {
    sources: sources.map((source) => source.at),
    leaving: sources
      .filter(({ from }) => choices.some((m) => m.from === from && m.to === "off"))
      .map((source) => source.at),
    targets: points.map((point) => {
      const there = pointAt(board, point);
      const mine = there.owner === moving;
      return {
        point,
        at: slotPosition({ kind: "point", index: point }, mine ? there.count : 0),
        occupied: !mine && there.count > 0,
      };
    }),
    off: legal.some((m) => m.to === "off"),
    bets: marked([view.dare.white, view.dare.black]),
    runners: marked([view.running, view.runners.white, view.runners.black]),
  };
}

/** A second tap on a destination commits the move. A wager gets explicit confirmation. */
export function pointChoice(
  aim: Aim,
  selected: Selection,
  point: number | null,
): Target | number | null {
  if (point === null) return null;
  const landing = aim.choices.find((choice) => choice.point === selected && choice.to === point);
  if (landing) return landing;
  if (!aim.choices.some((choice) => choice.point === point)) return null;
  if (aim.card === "runaway") return { point };
  return point === selected ? null : point;
}
