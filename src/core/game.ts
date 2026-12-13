import {
  applyMove,
  CHECKERS_PER_PLAYER,
  initialBoard,
  type Move,
  opponent,
  type Player,
} from "./board.ts";
import { cardBlock, counterpunch, playCard, rollDice } from "./cardPlay.ts";
import { type CardId, starterDeck } from "./cards.ts";
import { legalMoves, stillReversing } from "./moves.ts";
import { createRng, type Rng, shuffle } from "./rng.ts";
import {
  type CardTurn,
  cloneCards,
  type Command,
  type GameEvent,
  GameError,
  type GameState,
  type PlayerCards,
  type Result,
  withPlayer,
} from "./state.ts";
import { trackCheckers } from "./targets.ts";

export { cardBlock } from "./cardPlay.ts";
export { diceToPlay, legalMoves, possibleMoves } from "./moves.ts";
export {
  type CardTurn,
  type Command,
  type GameEvent,
  GameError,
  type GameState,
  type Phase,
  type PlayerCards,
  type Result,
  type TurnInfo,
  type WinReason,
} from "./state.ts";

export const OFFER_SIZE = 3;
export const HAND_LIMIT = 5;

export function canPlayCard(
  turn: CardTurn,
  card: CardId,
  traps: Parameters<typeof cardBlock>[2],
): boolean {
  return cardBlock(turn, card, traps) === null;
}

function freshCards(rng: Rng): PlayerCards {
  return { deck: shuffle(starterDeck(), rng), hand: [], discard: [], offer: [] };
}

const neither = { white: false, black: false } as const;

/** Deal different choices. Put repeats back on top, preserving their draw order. */
function deal(mine: PlayerCards, size: number, rng: Rng): void {
  const repeats: CardId[] = [];
  while (mine.offer.length < size) {
    if (mine.deck.length === 0) {
      mine.deck = shuffle(mine.discard, rng);
      mine.discard = [];
    }
    const card = mine.deck.pop();
    if (card === undefined) break;
    if (mine.offer.includes(card)) repeats.push(card);
    else mine.offer.push(card);
  }
  // Small decks can run out of distinct names.
  mine.offer.push(...repeats.splice(0, size - mine.offer.length));
  mine.deck.push(...repeats.toReversed());
}

/** Hands the turn to `player`: drops their shield and deals their card offer. */
function beginTurn(state: GameState, player: Player): Result {
  const rng = createRng(state.rng);
  const mine = cloneCards(state.cards[player]);
  const events: GameEvent[] = [];
  const bet = state.dare[player];
  const next: GameState = {
    ...state,
    current: player,
    dice: [],
    phase: "roll",
    cards: withPlayer(state.cards, player, mine),
    shielded: withPlayer(state.shielded, player, false),
    reversing: false,
    running: null,
    turn: state.turn + 1,
  };
  if (bet !== null) {
    // Any hit or Bribe has already cancelled the wager.
    const payout = applyMove(next.board, { player, from: bet, to: "off", die: 0 });
    next.board = payout.board;
    events.push({ type: "dareWon", player, point: bet }, ...payout.events);
    trackCheckers(next, events);
    if (next.board.off[player] === CHECKERS_PER_PLAYER) return win(next, events);
  }
  if (mine.hand.length < HAND_LIMIT) deal(mine, OFFER_SIZE, rng);
  const picking = mine.offer.length > 0;
  if (picking) events.push({ type: "cardsOffered", player, cards: [...mine.offer] });
  else if (mine.hand.length >= HAND_LIMIT) events.push({ type: "handFull", player });

  const split =
    state.cut &&
    state.cut.by !== player &&
    mine.offer.length === OFFER_SIZE &&
    mine.hand.length <= HAND_LIMIT - 2 &&
    state.cards[state.cut.by].hand.length <= HAND_LIMIT - 2;
  if (picking) next.phase = split ? "split" : "pick";
  next.rng = rng.state;
  return { state: next, events };
}

/**
 * Independent sources for what each player may not learn about the other. With one shared
 * seed, a player could work back from their own deck to the opponent's.
 */
export interface GameSeeds {
  white: number;
  black: number;
  /** Decides who starts, then every roll and reshuffle, unless the state is reseeded. */
  play: number;
}

function expandSeed(seed: number): GameSeeds {
  const rng = createRng(seed);
  const part = () => rng.int(0x1_0000_0000);
  return { white: part(), black: part(), play: part() };
}

/**
 * A new match. A single number gives a fully reproducible game, for local play and tests.
 * A server should pass three unrelated secrets instead.
 */
export function newGame(
  seed: number | GameSeeds,
  wins: Record<Player, number> = { white: 0, black: 0 },
): Result {
  const seeds = typeof seed === "number" ? expandSeed(seed) : seed;
  const cards = {
    white: freshCards(createRng(seeds.white)),
    black: freshCards(createRng(seeds.black)),
  };
  const rng = createRng(seeds.play);
  const first: Player = rng.int(2) === 0 ? "white" : "black";
  return beginTurn(
    {
      board: initialBoard(),
      current: first,
      dice: [],
      phase: "roll",
      winner: null,
      winReason: null,
      cards,
      shielded: { ...neither },
      hexes: { white: [], black: [] },
      wards: { white: [], black: [] },
      traps: { white: [], black: [] },
      cut: null,
      runners: { white: null, black: null },
      dare: { white: null, black: null },
      running: null,
      stolenPips: { white: 0, black: 0 },
      reversing: false,
      turn: 0,
      wins,
      rematch: { ...neither },
      rng: rng.state,
    },
    first,
  );
}

function pickCard(state: GameState, index: number): Result {
  if (state.phase !== "pick") throw new GameError("There is no card to pick right now");
  const player = state.current;
  const mine = cloneCards(state.cards[player]);
  const card = mine.offer[index];
  if (card === undefined) throw new GameError("No such card on offer");
  mine.hand.push(card);
  mine.offer.splice(index, 1);
  mine.discard.push(...mine.offer);
  mine.offer = [];
  return {
    state: {
      ...state,
      phase: "roll",
      cards: withPlayer(state.cards, player, mine),
    },
    events: [{ type: "cardPicked", player, card }],
  };
}

/** Give only the decision to the caster. There is no turn change or extra draw. */
function splitOffer(state: GameState, single: number): Result {
  const player = state.current;
  if (state.phase !== "split" || !state.cut || !state.cards[player].offer[single])
    throw new GameError("Choose one card to set apart");
  const by = state.cut.by;
  return {
    state: { ...state, phase: "choose", current: by, cut: { by, single } },
    events: [{ type: "offerSplit", player, single }],
  };
}

function choosePile(state: GameState, pile: "single" | "pair"): Result {
  const player = state.current;
  const owner = opponent(player);
  const single = state.cut?.single;
  if (state.phase !== "choose" || single == null) throw new GameError("There are no such piles");
  const mine = cloneCards(state.cards[player]);
  const theirs = cloneCards(state.cards[owner]);
  theirs.offer.forEach((card, index) => {
    const take = (index === single) === (pile === "single");
    (take ? mine : theirs).hand.push(card);
  });
  theirs.offer = [];
  return {
    state: {
      ...state,
      phase: "roll",
      current: owner,
      cut: null,
      cards: withPlayer(withPlayer(state.cards, player, mine), owner, theirs),
    },
    events: [{ type: "pileChosen", player, pile }],
  };
}

function roll(state: GameState): Result {
  if (state.phase !== "roll") throw new GameError("You cannot roll right now");
  return rollDice(state);
}

function moveChecker(state: GameState, wanted: Omit<Move, "player">): Result {
  const player = state.current;
  const legal = legalMoves(state).find(
    (m) => m.from === wanted.from && m.to === wanted.to && m.die === wanted.die,
  );
  if (!legal) throw new GameError("That move is not legal");

  const applied = applyMove(state.board, legal);
  const dice = [...state.dice];
  dice.splice(dice.indexOf(legal.die), 1);
  const events: GameEvent[] = [...applied.events];
  const moved: GameState = {
    ...state,
    board: applied.board,
    dice,
    reversing: stillReversing(state.reversing, legal),
  };
  if (legal.to !== "off" && applied.events.some((event) => event.type === "hit")) {
    counterpunch(moved, legal.to, events);
  }

  trackCheckers(moved, events);
  if (moved.board.off[player] < CHECKERS_PER_PLAYER) return { state: moved, events };
  return win(moved, events);
}

function win(moved: GameState, events: GameEvent[]): Result {
  const player = moved.current;
  events.push({ type: "gameWon", winner: player });
  const wins = { ...moved.wins, [player]: moved.wins[player] + 1 };
  return {
    state: { ...moved, dice: [], phase: "over", winner: player, winReason: "bearOff", wins },
    events,
  };
}

function endTurn(state: GameState): Result {
  if (state.phase !== "move") throw new GameError("Roll before ending your turn");
  if (legalMoves(state).length > 0) throw new GameError("You still have moves to play");
  const player = state.current;
  const next = opponent(player);
  const begun = beginTurn(state, next);
  return { state: begun.state, events: [{ type: "turnEnded", player, next }, ...begun.events] };
}

/**
 * Records that `player` wants to play again. Once both do, a new game starts with the same
 * seats and the running score. It is dealt from `seeds`; without them, from the game's own
 * RNG, which is fine for local play but lets a player work out the opponent's deck.
 */
function rematch(state: GameState, player: Player, seeds?: GameSeeds): Result {
  if (state.phase !== "over") throw new GameError("The game is not over yet");
  if (state.rematch[player]) throw new GameError("You have already asked for a rematch");
  if (!state.rematch[opponent(player)]) {
    return {
      state: { ...state, rematch: { ...state.rematch, [player]: true } },
      events: [{ type: "rematchOffered", player }],
    };
  }
  const started = newGame(seeds ?? state.rng, state.wins);
  return {
    state: started.state,
    events: [{ type: "gameStarted", first: started.state.current }, ...started.events],
  };
}

function foldOffer(cards: PlayerCards): PlayerCards {
  const copy = cloneCards(cards);
  if (copy.offer.length > 0) {
    copy.discard.push(...copy.offer);
    copy.offer = [];
  }
  return copy;
}

/**
 * Ends an active game in `player`'s favour after their opponent abandoned it. The caller
 * (the room server) is responsible for checking that the opponent has actually been away
 * past the reconnect grace period.
 */
function claimVictory(state: GameState, player: Player): Result {
  if (state.phase === "over") throw new GameError("The game is over");
  const wins = { ...state.wins, [player]: state.wins[player] + 1 };
  const cards = {
    white: foldOffer(state.cards.white),
    black: foldOffer(state.cards.black),
  };
  return {
    state: {
      ...state,
      dice: [],
      phase: "over",
      winner: player,
      winReason: "abandoned",
      cards,
      wins,
    },
    events: [{ type: "gameWon", winner: player }],
  };
}

/**
 * The single entry point for changing a game. Throws `GameError` when the rules say no.
 * `seeds` deal the new game if this command starts a rematch; a server must pass them.
 */
export function applyCommand(
  state: GameState,
  player: Player,
  command: Command,
  seeds?: GameSeeds,
): Result {
  if (command.type === "rematch") return rematch(state, player, seeds);
  if (command.type === "claimVictory") return claimVictory(state, player);
  if (state.phase === "over") throw new GameError("The game is over");
  if (player !== state.current) throw new GameError("It is not your turn");
  switch (command.type) {
    case "pickCard":
      return pickCard(state, command.index);
    case "splitOffer":
      return splitOffer(state, command.index);
    case "choosePile":
      return choosePile(state, command.pile);
    case "roll":
      return roll(state);
    case "move":
      return moveChecker(state, command);
    case "playCard": {
      const played = playCard(state, command);
      if (state.cards[player].hand[command.index] !== "daredevil") return played;
      const ended = endTurn(played.state);
      return { state: ended.state, events: [...played.events, ...ended.events] };
    }
    case "endTurn":
      return endTurn(state);
  }
}
