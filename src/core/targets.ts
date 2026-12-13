import { applyMove, isHome, legalMovesForDie, opponent, pointAt } from "./board.ts";
import type { CardId } from "./cards.ts";
import { legalMoves } from "./moves.ts";
import { type CardTurn, type GameEvent, type GameState, withPlayer } from "./state.ts";

export type TargetCard = "tandem" | "bribe" | "daredevil" | "runaway";
export interface Target {
  point: number;
  to?: number;
}

export function needsTarget(card: CardId): card is TargetCard {
  return card === "tandem" || card === "bribe" || card === "daredevil" || card === "runaway";
}

/** Both the board highlights and the server use this list. No hidden information. */
export function cardTargets(turn: CardTurn, card: TargetCard): Target[] {
  if (turn.phase !== "move") return [];
  const { board, current, dice, shielded } = turn;
  const them = opponent(current);
  switch (card) {
    case "runaway":
      if (turn.hexes[them].includes(card)) return [];
      return board.points.flatMap((p, point) => (p.owner === them ? [{ point }] : []));
    case "daredevil": {
      if (shielded[current] || legalMoves(turn).length) return [];
      const threats = new Set<number>();
      for (let die = 1; die <= 6; die++) {
        for (const { to } of legalMovesForDie(board, them, die)) {
          if (to !== "off" && !isHome(current, to) && pointAt(board, to).owner === current)
            threats.add(to);
        }
      }
      return [...threats].map((point) => ({ point }));
    }
    case "bribe":
      if (shielded[them] || board.bar[current] || board.bar[them]) return [];
      return [...new Set(dice)].flatMap((die) =>
        // Treat all friendly blots as protected so the copied move can never hit.
        legalMovesForDie(board, them, die, true).flatMap(({ from, to }) =>
          from !== "bar" && to !== "off" ? [{ point: from, to }] : [],
        ),
      );
    case "tandem":
      return legalMoves(turn).flatMap(({ from, to }) =>
        from !== "bar" &&
        to !== "off" &&
        (current === "white" ? from > to : from < to) &&
        pointAt(board, from).count === 2 &&
        pointAt(board, to).count === 0
          ? [{ point: from, to }]
          : [],
      );
  }
}

/** Validated board actions. The distance determines the die, even on doubles. */
export function moveByCard(
  next: GameState,
  card: "bribe" | "tandem",
  from: number,
  to: number,
  events: GameEvent[],
): void {
  const die = Math.abs(to - from);
  const player = card === "tandem" ? next.current : opponent(next.current);
  if (card === "tandem") {
    next.dice = next.dice.toSpliced(next.dice.indexOf(die), 1);
    next.reversing = false;
  }
  for (let i = 0; i < (card === "tandem" ? 2 : 1); i++) {
    const moved = applyMove(next.board, { player, from, to, die });
    next.board = moved.board;
    events.push(...moved.events);
  }
}

/** Marks travel with the top checker. A hit removes it, even from a stack during Quake. */
export function trackCheckers(next: GameState, events: GameEvent[]): void {
  let followed = false;
  for (const event of events) {
    if (event.type !== "pieceMoved" && event.type !== "hit") continue;
    const { player } = event;
    const from = event.type === "hit" ? event.point : event.from;
    const to = event.type === "pieceMoved" && event.to !== "off" ? event.to : null;
    if (from === "bar") continue;
    if (next.dare[player] === from) next.dare = withPlayer(next.dare, player, null);
    if (next.runners[player] === from) {
      next.runners = withPlayer(next.runners, player, to);
      if (to === null)
        next.hexes = withPlayer(
          next.hexes,
          player,
          next.hexes[player].filter((hex) => hex !== "runaway"),
        );
    }
    if (player !== next.current || next.running === null) continue;
    if (event.type === "hit") {
      if (next.running === from) next.running = null;
    } else if (!followed) {
      next.running = from === next.running ? to : null;
      followed = true; // Tandem moves the same stack twice.
    }
  }
}
