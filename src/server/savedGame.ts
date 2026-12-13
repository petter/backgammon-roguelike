import type { Player } from "../core/board.ts";
import { type CardId, isHex } from "../core/cards.ts";
import type { GameState, PlayerCards } from "../core/game.ts";

/** State added after games were first saved; a game saved before it has none. */
type Added =
  | "wins"
  | "rematch"
  | "winReason"
  | "hexes"
  | "wards"
  | "traps"
  | "dare"
  | "runners"
  | "running"
  | "cut"
  | "stolenPips"
  | "reversing"
  | "turn";

const retired: Record<string, CardId> = {
  sageSmoke: "tandem",
  curseEater: "bribe",
  crackedDice: "runaway",
  shackles: "daredevil",
  keenEye: "theCut",
};

const replace = (id: CardId) => retired[id] ?? id;

function migrate(piles: PlayerCards): PlayerCards {
  return {
    hand: piles.hand.map(replace),
    offer: piles.offer.map(replace),
    deck: piles.deck.map(replace),
    discard: piles.discard.map(replace),
  };
}

/**
 * Brings a saved game up to date. One saved before matches kept a score has none; if it
 * is already won, the win is the one thing known about the match, so it is counted, and
 * treated as a normal bear-off. One saved before curses, wards and traps has none of them.
 * One saved before turns were counted starts counting at 0 from where it stands.
 */
export function upToDate(
  game: Omit<GameState, Added> &
    Partial<Pick<GameState, Added>> & {
      extraOffer?: Record<Player, boolean>;
      bonusDice?: Record<Player, number>;
    },
): GameState {
  const { extraOffer, bonusDice: _bonus, ...saved } = game;
  const pending = (["white", "black"] as const).find((p) => extraOffer?.[p]);
  const active = (player: Player) =>
    (game.hexes?.[player] ?? []).filter((id) => !retired[id] && isHex(id));
  const none = { white: 0, black: 0, ...(game.winner ? { [game.winner]: 1 } : {}) };
  const no = { white: false, black: false };
  return {
    ...saved,
    cards:
      game.cut === undefined
        ? { white: migrate(game.cards.white), black: migrate(game.cards.black) }
        : game.cards,
    wins: game.wins ?? none,
    rematch: game.rematch ?? no,
    winReason: game.winReason ?? (game.winner ? "bearOff" : null),
    hexes:
      game.hexes && game.cut !== undefined
        ? game.hexes
        : { white: active("white"), black: active("black") },
    wards: game.wards ?? { white: [], black: [] },
    traps: game.traps ?? { white: [], black: [] },
    cut: game.cut ?? (pending ? { by: pending, single: null } : null),
    dare: game.dare ?? { white: null, black: null },
    runners: game.runners ?? { white: null, black: null },
    running: game.running ?? null,
    stolenPips: game.stolenPips ?? { white: 0, black: 0 },
    reversing: game.reversing ?? false,
    turn: game.turn ?? 0,
  };
}
