import type { Player } from "../core/board.ts";
import { CARDS, type CardId } from "../core/cards.ts";
import type { PlayerView } from "../core/view.ts";

/**
 * A card lying on the table in front of a player beside their checkers: a hex waiting to
 * bite them, a ward standing guard, a trap set face down, or a boon still to come.
 */
export interface Mark {
  kind: "hex" | "ward" | "trap" | "boon";
  /** The card that lies there. `null` for the opponent's trap, which is seen only from the back. */
  card: CardId | null;
  /** Lies face down: a trap. Its owner may still look at it. */
  faceDown: boolean;
  /** What to call it: the card's name, or "A trap" when that is secret. */
  label: string;
  /** What it does now, in a line. */
  title: string;
}

export function marksFor(view: PlayerView, player: Player): Mark[] {
  const marks: Mark[] = [];
  const mark = (kind: Mark["kind"], card: CardId, title: string) =>
    marks.push({ kind, card, faceDown: false, label: CARDS[card].name, title });
  const turn = view.phase !== "over" && view.current === player;
  if (turn && view.reversing) {
    mark("hex", "backstep", "The next move goes backwards if possible. Bar entry comes first.");
  }
  if (turn && view.running !== null)
    mark("hex", "runaway", "Keep moving the red-ringed checker while it can move.");
  for (const hex of view.hexes[player]) {
    mark(
      "hex",
      hex,
      hex === "runaway"
        ? "The red-ringed checker must keep moving next turn."
        : "A hex. Bites at the next roll.",
    );
  }
  for (const ward of view.wards[player]) {
    mark(
      "ward",
      ward,
      ward === "mirror"
        ? "A ward. Throws the next hex back at whoever cast it."
        : "A ward. Blocks the next hex.",
    );
  }
  if (view.shielded[player]) {
    mark("boon", "shield", "Checkers cannot be hit until this player's next turn.");
  }
  if (view.dare[player] !== null)
    mark("boon", "daredevil", "The gold-ringed checker bears off next turn if it stays put.");
  const stolen = view.stolenPips[player];
  if (stolen > 0) mark("boon", "leadWeight", `Gain a ${stolen} on the next roll.`);
  if (view.cut?.by === player)
    mark("boon", "theCut", "First choice of piles when both hands have room for two cards.");
  if (player === view.you) {
    for (const trap of view.traps) {
      marks.push({
        kind: "trap",
        card: trap,
        faceDown: true,
        label: CARDS[trap].name,
        title: "Set face down. Only its owner knows which trap it is.",
      });
    }
  } else {
    for (let i = 0; i < view.counts[player].traps; i++) {
      marks.push({
        kind: "trap",
        card: null,
        faceDown: true,
        label: "A trap",
        title:
          "Set face down. It springs on something the other player does, and only then shows which it is.",
      });
    }
  }
  return marks;
}
