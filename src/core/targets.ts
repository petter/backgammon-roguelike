import { applyMove, legalMovesForDie, opponent, pointAt } from "./board.ts";
import type { CardId } from "./cards.ts";
import { legalMoves } from "./moves.ts";
import type { CardTurn, GameEvent, GameState } from "./state.ts";

export type TargetCard = "tandem" | "bribe";
export interface Target {
  point: number;
  to: number;
}

export function needsTarget(card: CardId): card is TargetCard {
  return card === "tandem" || card === "bribe";
}

/** Both the board highlights and the server use this list. No hidden information. */
export function cardTargets(turn: CardTurn, card: TargetCard): Target[] {
  if (turn.phase !== "move") return [];
  const { board, current, dice, shielded } = turn;
  const them = opponent(current);
  switch (card) {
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
  card: TargetCard,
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
