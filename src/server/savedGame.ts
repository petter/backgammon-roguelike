import type { Player } from "../core/board.ts";
import { type CardId, isHex, isTrap, type TrapId, type WardId } from "../core/cards.ts";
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
 * One saved while Glass Mirror was a trap stands it up as the ward it is again; pips Lead
 * Weight had banked for a later roll are dropped.
 */
export function upToDate(
  game: Omit<GameState, Added> &
    Partial<Pick<GameState, Added>> & {
      extraOffer?: Record<Player, boolean>;
      bonusDice?: Record<Player, number>;
      stolenPips?: Record<Player, number>;
    },
): GameState {
  const { extraOffer, bonusDice: _bonus, stolenPips: _stolen, ...saved } = game;
  // A trap then, a ward now: the saved list may hold it though the type no longer does.
  const trapped = (player: Player) => (game.traps?.[player] ?? []) as CardId[];
  const traps = (player: Player) =>
    trapped(player).filter((id): id is TrapId => id !== "mirror" && isTrap(id));
  const wasTrap = (player: Player) => trapped(player).includes("mirror");
  const wards = (player: Player): WardId[] => {
    const standing = game.wards?.[player] ?? [];
    return wasTrap(player) && !standing.includes("mirror") ? [...standing, "mirror"] : standing;
  };
  // A set trap is in no pile; a standing ward went to the discard as it was played.
  const piles = (player: Player): PlayerCards => {
    const mine = game.cut === undefined ? migrate(game.cards[player]) : game.cards[player];
    return wasTrap(player) ? { ...mine, discard: [...mine.discard, "mirror"] } : mine;
  };
  const pending = (["white", "black"] as const).find((p) => extraOffer?.[p]);
  const active = (player: Player) =>
    (game.hexes?.[player] ?? []).filter((id) => !retired[id] && isHex(id));
  const none = { white: 0, black: 0, ...(game.winner ? { [game.winner]: 1 } : {}) };
  const no = { white: false, black: false };
  return {
    ...saved,
    cards: { white: piles("white"), black: piles("black") },
    wins: game.wins ?? none,
    rematch: game.rematch ?? no,
    winReason: game.winReason ?? (game.winner ? "bearOff" : null),
    hexes:
      game.hexes && game.cut !== undefined
        ? game.hexes
        : { white: active("white"), black: active("black") },
    wards: { white: wards("white"), black: wards("black") },
    traps: { white: traps("white"), black: traps("black") },
    cut: game.cut ?? (pending ? { by: pending, single: null } : null),
    dare: game.dare ?? { white: null, black: null },
    runners: game.runners ?? { white: null, black: null },
    running: game.running ?? null,
    reversing: game.reversing ?? false,
    turn: game.turn ?? 0,
  };
}
