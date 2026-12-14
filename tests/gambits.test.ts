import { describe, expect, it } from "vitest";

import { boardChoices, pointChoice } from "../src/app/boardChoices.ts";
import { emptyBoard, place, pointAt } from "../src/core/board.ts";
import {
  applyCommand,
  cardBlock,
  type Command,
  GameError,
  type GameState,
  legalMoves,
} from "../src/core/game.ts";
import { cardTargets, type Target } from "../src/core/targets.ts";
import { viewFor } from "../src/core/view.ts";
import { parseClientMessage } from "../src/net/protocol.ts";
import { upToDate } from "../src/server/savedGame.ts";
import { marksFor } from "../src/ui/marks.ts";
import { cards, game, hand } from "./helpers.ts";

const act = (s: GameState, command: Command) => applyCommand(s, s.current, command);
const play = (s: GameState, target: Partial<Target> = {}) =>
  act(s, { type: "playCard", index: 0, ...target });
const end = (s: GameState) => act(s, { type: "endTurn" });
const roll = (s: GameState) => act(s, { type: "roll" }).state;

describe("Tandem", () => {
  it.each(["white", "black"] as const)(
    "moves exactly two %s checkers together on one die",
    (current) => {
      const board = emptyBoard();
      const to = current === "white" ? 7 : 13;
      place(board, current, 10, 2);
      place(board, current, 16, 3);
      const s = game({ board, current, dice: [3, 3], cards: hand(current, "tandem") });
      expect(cardTargets(s, "tandem")).toEqual([{ point: 10, to }]);
      const { state, events } = play(s, { point: 10, to });
      expect(state.dice).toEqual([3]);
      expect(pointAt(state.board, 10).count).toBe(0);
      expect(pointAt(state.board, to)).toEqual({ owner: current, count: 2 });
      expect(events.map((e) => e.type)).toEqual(["cardPlayed", "pieceMoved", "pieceMoved"]);
      expect(pointAt(s.board, 10).count).toBe(2);
      expect(s.dice).toEqual([3, 3]);
    },
  );

  it("rejects a hit, a friendly landing, a backward move and playing past the bar", () => {
    const s = game({ dice: [2, 3], cards: hand("white", "tandem") });
    place(s.board, "white", 10, 2);
    place(s.board, "white", 8, 1);
    place(s.board, "black", 7, 1);
    expect(cardTargets(s, "tandem")).toEqual([]);
    expect(() => play(s, { point: 10, to: 7 })).toThrow(GameError);
    s.board.points[7] = { owner: null, count: 0 };
    expect(() => play(s, { point: 10, to: 8 })).toThrow(GameError);
    expect(cardTargets({ ...s, reversing: true }, "tandem")).toEqual([]);
    s.board.bar.white = 1;
    expect(cardBlock(s, "tandem", [])).toBeTruthy();
  });

  it("keeps a Runaway on the pair when the two checkers land", () => {
    const s = game({ running: 10, dice: [2, 3], cards: hand("white", "tandem") });
    place(s.board, "white", 10, 2);
    place(s.board, "white", 18, 2);
    const moved = play(s, { point: 10, to: 7 }).state;
    expect(moved.running).toBe(7);
    expect(legalMoves(moved).map((m) => m.from)).toEqual([7]);
  });
});

describe("Bribe", () => {
  it("copies a two, opens the enemy pair, then hits with a three", () => {
    const s = game({ dice: [3, 2], cards: hand("white", "bribe") });
    place(s.board, "white", 7, 1);
    place(s.board, "black", 4, 2);
    expect(cardTargets(s, "bribe")).toEqual([{ point: 4, to: 6 }]);
    const moved = play(s, { point: 4, to: 6 }).state;
    expect(moved.dice).toEqual([3, 2]);
    const hit = act(moved, { type: "move", from: 7, to: 4, die: 3 }).state;
    expect(hit.board.bar.black).toBe(1);
    expect(hit.dice).toEqual([2]);
    expect(pointAt(hit.board, 6).owner).toBe("black");
  });

  it("respects enemy direction, both bars and Bulwark and never hits or bears off", () => {
    const s = game({ current: "black", dice: [1, 2, 4], cards: hand("black", "bribe") });
    place(s.board, "white", 3, 1);
    place(s.board, "black", 1, 1);
    expect(cardTargets(s, "bribe")).toEqual([{ point: 3, to: 2 }]);
    for (const target of [
      {},
      { point: 3 },
      { point: 3, to: 1 },
      { point: 3, to: 4 },
      { point: 3, to: 0 },
    ])
      expect(() => play(s, target)).toThrow(GameError);
    for (const player of ["white", "black"] as const) {
      s.board.bar[player] = 1;
      expect(cardTargets(s, "bribe")).toEqual([]);
      s.board.bar[player] = 0;
    }
    s.shielded.white = true;
    expect(cardTargets(s, "bribe")).toEqual([]);
  });

  it("shows valid sources, then destinations, without treating an enemy stack as a hit", () => {
    const s = game({ dice: [2], cards: hand("white", "bribe") });
    place(s.board, "black", 3, 2);
    place(s.board, "black", 5, 1);
    const aim = { card: "bribe", index: 0, choices: cardTargets(s, "bribe") } as const;
    const v = viewFor(s, "white");
    expect(boardChoices(v, [], null, aim).sources).toHaveLength(2);
    expect(pointChoice(aim, null, 3)).toBe(3);
    expect(boardChoices(v, [], 3, aim).targets).toMatchObject([{ point: 5, occupied: false }]);
    expect(pointChoice(aim, 3, 5)).toEqual({ point: 3, to: 5 });
    expect(pointChoice(aim, 3, 3)).toBeNull();
    expect(pointChoice(aim, 3, 15)).toBeNull();
  });
});

describe("Daredevil", () => {
  function wager() {
    const s = game({ cards: hand("white", "daredevil") });
    place(s.board, "white", 10, 1);
    place(s.board, "black", 7, 1);
    return s;
  }

  it("only offers an exposed blot outside home at the end of play", () => {
    const s = wager();
    place(s.board, "white", 5, 1);
    place(s.board, "white", 11, 2);
    place(s.board, "white", 22, 1);
    place(s.board, "black", 1, 1);
    expect(cardTargets(s, "daredevil")).toEqual([{ point: 10 }]);
    expect(cardTargets({ ...s, dice: [3] }, "daredevil")).toEqual([]);
    expect(cardTargets({ ...s, shielded: { white: true, black: false } }, "daredevil")).toEqual([]);
    expect(pointChoice({ card: "daredevil", index: 0, choices: [{ point: 10 }] }, null, 10)).toBe(
      10,
    );
    s.board.bar.black = 1;
    expect(cardTargets(s, "daredevil")).toEqual([]);
  });

  it("ends the turn atomically and can win before the following deal", () => {
    const s = wager();
    s.board.off.white = 14;
    const bet = play(s, { point: 10 });
    expect(bet.events.map((e) => e.type)).toEqual(["cardPlayed", "turnEnded"]);
    expect(bet.state.current).toBe("black");
    const v = viewFor(bet.state, "black");
    expect(marksFor(v, "white").map((m) => m.card)).toContain("daredevil");
    expect(boardChoices(v, [], null, null).bets).toHaveLength(1);
    const paid = end({ ...bet.state, phase: "move" });
    expect(paid.state.winner).toBe("white");
    expect(paid.state.wins.white).toBe(1);
    expect(paid.state.dare.white).toBeNull();
    expect(paid.events.map((e) => e.type)).toEqual([
      "turnEnded",
      "dareWon",
      "pieceMoved",
      "gameWon",
    ]);
  });

  it("loses a bet on a hit or forced displacement", () => {
    const bet = play(wager(), { point: 10 }).state;
    const s = game({ ...bet, phase: "move", dice: [3], cards: hand("black", "bribe") });
    const hit = act(s, { type: "move", from: 7, to: 10, die: 3 }).state;
    expect(hit.dare.white).toBeNull();
    expect(end(hit).state.board.off.white).toBe(0);
    const pushed = play({ ...s, dice: [2] }, { point: 10, to: 8 }).state;
    expect(pushed.dare.white).toBeNull();
    expect(pointAt(pushed.board, 8).owner).toBe("white");
    expect(bet.dare.white).toBe(10);
  });

  it("keeps consecutive wagers on different checkers separate", () => {
    const first = play(wager(), { point: 10 }).state;
    const second = play(
      { ...first, phase: "move", cards: hand("black", "daredevil") },
      { point: 7 },
    ).state;
    expect(second.dare).toEqual({ white: null, black: 7 });
    expect(second.board.off.white).toBe(1);
  });
});

describe("Runaway", () => {
  function setup() {
    const s = game({ cards: hand("white", "runaway", "bribe") });
    place(s.board, "white", 18, 1);
    place(s.board, "black", 3, 2);
    place(s.board, "black", 8, 1);
    return s;
  }

  it("lets the victim choose dice and follows the marked checker across a stack", () => {
    const marked = play(setup(), { point: 3 }).state;
    expect(marked.runners.black).toBe(3);
    const s = { ...roll(end(marked).state), dice: [5, 2] };
    expect(s.running).toBe(3);
    expect(s.runners.black).toBeNull();
    expect(s.hexes.black).toEqual([]);
    expect(legalMoves(s).map((m) => m.to)).toEqual([8, 5]);
    expect(() => act(s, { type: "move", from: 8, to: 10, die: 2 })).toThrow(GameError);
    const stacked = act(s, { type: "move", from: 3, to: 8, die: 5 }).state;
    expect(legalMoves(stacked).map((m) => m.from)).toEqual([8]);
    const last = act(stacked, { type: "move", from: 8, to: 10, die: 2 }).state;
    expect(end(last).state.running).toBeNull();
  });

  it("puts entry and Backstep first, then releases a blocked runner", () => {
    const s = game({ running: 10, reversing: true, dice: [1, 2, 3] });
    place(s.board, "white", 10, 1);
    s.board.bar.white = 1;
    const entry = act(s, { type: "move", from: "bar", to: 23, die: 1 }).state;
    expect(entry.running).toBe(10);
    expect(entry.reversing).toBe(true);
    const back = act(entry, { type: "move", from: 10, to: 12, die: 2 }).state;
    place(back.board, "black", 9, 2);
    expect(legalMoves(back).map((m) => m.from)).toEqual([23]);
    expect(act(back, { type: "move", from: 23, to: 20, die: 3 }).state.running).toBeNull();
  });

  it("allows a free step by another checker only when the runner has no legal die", () => {
    const s = game({ running: 6, dice: [1], cards: hand("white", "quietStep") });
    place(s.board, "white", 6, 1);
    place(s.board, "white", 12, 1);
    expect(cardBlock(s, "quietStep", [])).toBe("Move your Runaway first");
    place(s.board, "black", 5, 2);
    expect(play(s).state.running).toBeNull();
    expect(play({ ...s, dice: [] }).state.running).toBeNull();
  });

  it("follows Bribe, but cancels the queued hex if Quake dislodges its checker", () => {
    const s = play(setup(), { point: 3 }).state;
    const pushed = play({ ...s, dice: [2] }, { point: 3, to: 5 }).state;
    expect(pushed.runners.black).toBe(5);
    // Quake takes lone checkers only: thin the marked stack down to one first.
    pointAt(s.board, 3).count = 1;
    const swept = play({ ...s, cards: hand("white", "quake") }).state;
    expect(swept.runners.black).toBeNull();
    expect(swept.hexes.black).toEqual([]);
    expect(pointAt(swept.board, 3).count).toBe(0);
  });

  it("clears a live mark when Counterpunch hits the runner", () => {
    const s = game({ running: 8, dice: [2, 1], traps: { white: [], black: ["counterpunch"] } });
    place(s.board, "white", 8, 1);
    place(s.board, "black", 6, 1);
    const after = act(s, { type: "move", from: 8, to: 6, die: 2 }).state;
    expect(after.running).toBeNull();
    expect(after.board.bar.white).toBe(1);
  });

  it("reflects to the caster's rearmost checker without overwriting a live hex", () => {
    const s = setup();
    place(s.board, "white", 7, 1);
    s.running = 7;
    s.wards.black = ["mirror"];
    const bounced = play(s, { point: 3 }).state;
    expect(bounced.runners).toEqual({ white: 18, black: null });
    expect(bounced.running).toBe(7);
    s.wards.white = ["horseshoe"];
    const blocked = play(s, { point: 3 }).state;
    expect(blocked.runners).toEqual({ white: null, black: null });
    expect(blocked.hexes.white).toEqual([]);
  });
});

describe("The Cut", () => {
  function ready() {
    const s = game({
      cards: {
        white: cards({ hand: ["theCut"] }),
        black: cards({ deck: ["bribe", "tandem", "reroll"] }),
      },
    });
    return play(s).state;
  }
  it("waits for both hands to have two spaces, without replacing a full hand or overfilling", () => {
    for (const p of ["white", "black"] as const) {
      const s = ready();
      s.cards[p].hand = ["charm", "reroll", "quake", "loaded"];
      const offered = end(s).state;
      expect(offered.phase).toBe("pick");
      expect(offered.cut?.by).toBe("white");
      s.cards[p].hand.pop();
      expect(end(s).state.phase).toBe("split");
    }
  });
  it.each(["single", "pair"] as const)(
    "gives the caster the %s and returns the roll to the dealer",
    (pile) => {
      const s = end(ready()).state;
      expect(s.phase).toBe("split");
      expect(s.turn).toBe(2);
      expect(viewFor(s, "white").offer).toEqual([]);
      expect(() => act(s, { type: "pickCard", index: 0 })).toThrow(GameError);
      expect(() => act(s, { type: "splitOffer", index: 3 })).toThrow(GameError);
      const split = act(s, { type: "splitOffer", index: 0 }).state;
      expect(split.current).toBe("white");
      expect(split.turn).toBe(s.turn);
      expect(viewFor(split, "white").offer).toEqual(["reroll", "tandem", "bribe"]);
      expect(() => act(split, { type: "roll" })).toThrow(GameError);
      const result = act(split, { type: "choosePile", pile });
      const one = ["reroll"],
        two = ["tandem", "bribe"];
      expect(result.state.cards.white.hand).toEqual(pile === "single" ? one : two);
      expect(result.state.cards.black.hand).toEqual(pile === "single" ? two : one);
      expect(result.state).toMatchObject({ phase: "roll", current: "black", cut: null });
      expect(result.state.turn).toBe(s.turn);
      expect(result.state.cards.black.offer).toEqual([]);
      expect(split.cards.white.hand).toEqual([]);
      expect(result.events.map((e) => e.type)).toEqual(["pileChosen"]);
    },
  );
});

describe("wire and saved games", () => {
  const parse = (command: unknown) =>
    parseClientMessage(JSON.stringify({ type: "command", command }));
  it("accepts board coordinates and both draft commands, rejecting malformed choices", () => {
    for (const command of [
      { type: "playCard", point: 0, to: 23, index: 0 },
      { type: "playCard", point: 1, index: 4 },
      { type: "splitOffer", index: 2 },
      { type: "choosePile", pile: "single" },
    ])
      expect(parse(command)).toEqual({ type: "command", command });
    for (const command of [
      { type: "playCard", point: 24, index: 0 },
      { type: "playCard", point: 1.5, index: 1 },
      { type: "playCard", index: 2, to: 1 },
      { type: "splitOffer", index: 3 },
      { type: "choosePile", pile: "both" },
    ])
      expect(parse(command)).toBeNull();
    expect(() => play(game({ cards: hand("white", "charm") }), { point: 1 })).toThrow(GameError);
  });

  it("converts retired cards in every pile and expires obsolete hexes on load", () => {
    const { cut: _cut, ...legacy } = game();
    const saved = {
      ...legacy,
      cards: {
        ...legacy.cards,
        white: {
          hand: ["sageSmoke", "shackles"],
          deck: ["crackedDice"],
          discard: ["curseEater"],
          offer: ["keenEye"],
        },
      },
      extraOffer: { white: false, black: true },
      hexes: { white: ["shackles", "crackedDice", "backstep"], black: [] },
    };
    const upgraded = upToDate(saved as unknown as Parameters<typeof upToDate>[0]);
    expect(upgraded.cards.white).toEqual({
      hand: ["tandem", "daredevil"],
      deck: ["runaway"],
      discard: ["bribe"],
      offer: ["theCut"],
    });
    expect(upgraded.cut?.by).toBe("black");
    expect(upgraded.hexes.white).toEqual(["backstep"]);
    expect(upToDate(upgraded)).toEqual(upgraded);
  });

  it("stands a Glass Mirror saved as a trap back up as a ward, and drops banked pips", () => {
    const saved = {
      ...game({ wards: { white: [], black: ["mirror"] } }),
      traps: { white: ["mirror", "looseBoard"], black: ["mirror"] },
      stolenPips: { white: 3, black: 0 },
    };
    const upgraded = upToDate(saved as unknown as Parameters<typeof upToDate>[0]);
    expect(upgraded.traps).toEqual({ white: ["looseBoard"], black: [] });
    expect(upgraded.wards).toEqual({ white: ["mirror"], black: ["mirror"] });
    expect(upgraded.cards.white.discard).toEqual(["mirror"]);
    expect(upgraded.cards.black.discard).toEqual(["mirror"]);
    expect(upgraded).not.toHaveProperty("stolenPips");
    expect(upToDate(upgraded)).toEqual(upgraded);
  });
});
