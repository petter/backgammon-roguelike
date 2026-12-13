import { type BoardState, initialBoard, opponent, type Player } from "./board.ts";
import type { CardId, HexId, TrapId, WardId } from "./cards.ts";
import type { GameEvent, GameState, Phase, WinReason } from "./game.ts";

/**
 * Everything one player is allowed to know. Built field by field, so anything added to
 * `GameState` stays secret until it is listed here.
 */
export interface PlayerView {
  you: Player;
  board: BoardState;
  current: Player;
  dice: number[];
  phase: Phase;
  winner: Player | null;
  winReason: WinReason | null;
  shielded: Record<Player, boolean>;
  /** Hexes waiting on each player, oldest first. */
  hexes: Record<Player, HexId[]>;
  /** Wards standing in front of each player. */
  wards: Record<Player, WardId[]>;
  /** Your own traps. The opponent's are only counted, in `counts`. */
  traps: TrapId[];
  cut: GameState["cut"];
  dare: GameState["dare"];
  runners: GameState["runners"];
  running: number | null;
  stolenPips: Record<Player, number>;
  /** The player on turn is under Backstep: their next checker move goes backwards. */
  reversing: boolean;
  /** Turns begun this game, both players' counted. */
  turn: number;
  /** Games won in this match so far. */
  wins: Record<Player, number>;
  /** Who has asked to play again, once the game is over. */
  rematch: Record<Player, boolean>;
  hand: CardId[];
  /** Your own offer, or the two public piles after a split. */
  offer: CardId[];
  /** Pile sizes and set traps for both players. Contents stay hidden. */
  counts: Record<Player, { hand: number; deck: number; discard: number; traps: number }>;
}

export function viewFor(state: GameState, viewer: Player): PlayerView {
  const count = (player: Player) => ({
    hand: state.cards[player].hand.length,
    deck: state.cards[player].deck.length,
    discard: state.cards[player].discard.length,
    traps: state.traps[player].length,
  });
  return {
    you: viewer,
    board: state.board,
    current: state.current,
    dice: state.dice,
    phase: state.phase,
    winner: state.winner,
    winReason: state.winReason,
    shielded: state.shielded,
    hexes: state.hexes,
    wards: state.wards,
    traps: state.traps[viewer],
    cut: state.cut,
    dare: state.dare,
    runners: state.runners,
    running: state.running,
    stolenPips: state.stolenPips,
    reversing: state.reversing,
    turn: state.turn,
    wins: state.wins,
    rematch: state.rematch,
    hand: state.cards[viewer].hand,
    offer: state.cards[state.phase === "choose" ? opponent(state.current) : viewer].offer,
    counts: { white: count("white"), black: count("black") },
  };
}

/**
 * Hides what the viewer may not see: which cards the opponent was offered and picked, and
 * which trap they set.
 */
export function redactEvent(event: GameEvent, viewer: Player): GameEvent {
  if (event.type === "trapSet" && event.player !== viewer) return { ...event, card: null };
  if (event.type === "cardsOffered" && event.player !== viewer) return { ...event, cards: null };
  if (event.type === "cardPicked" && event.player !== viewer) return { ...event, card: null };
  return event;
}

const OPENING = JSON.stringify(initialBoard());

/** A game nobody has moved in yet: joining it is the start of the match, not a return to it. */
export function isUntouched(view: PlayerView): boolean {
  return (
    view.wins.white + view.wins.black === 0 &&
    view.phase !== "over" &&
    JSON.stringify(view.board) === OPENING
  );
}
