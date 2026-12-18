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
import { redactEvent, viewFor } from "../src/core/view.ts";
import { parseClientMessage } from "../src/net/protocol.ts";
import { upToDate } from "../src/server/savedGame.ts";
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

describe("Cold Feet", () => {
  it("stays hidden until a legal cover, spends one die and allows a retry", () => {
    const s = game({ cards: hand("white", "coldFeet", "counterpunch") });
    place(s.board, "black", 3, 2);
    place(s.board, "black", 6, 1);
    expect(() => play(s, { point: 3, to: 6 })).toThrow(GameError);
    const set = play(s);
    expect(redactEvent(set.events[0]!, "black")).toEqual({
      type: "trapSet",
      player: "white",
      card: null,
    });
    expect(cardBlock(set.state, "coldFeet", set.state.traps.white)).toBe(
      "You already have Cold Feet set",
    );
    const turn = { ...roll(end(play(set.state).state).state), dice: [3, 3] };
    const view = viewFor(turn, "black");
    expect(view.counts.white.traps).toBe(2);
    expect(view.traps).toEqual([]);
    expect(legalMoves(turn)).toEqual(legalMoves(view));
    const cover = { type: "move", from: 3, to: 6, die: 3 } as const;
    expect(() => act(turn, { ...cover, die: 2 })).toThrow(GameError);
    const { state, events } = act(turn, cover);
    expect(events).toEqual([{ type: "trapSprung", player: "white", card: "coldFeet" }]);
    expect(state.board).toEqual(turn.board);
    expect(state.dice).toEqual([3]);
    expect(state.traps.white).toEqual(["counterpunch"]);
    expect(state.cards.white.discard).toEqual(["coldFeet"]);
    expect(turn.traps.white).toEqual(["coldFeet", "counterpunch"]);
    expect(turn.cards.white.discard).toEqual([]);
    expect(turn.dice).toEqual([3, 3]);
    const retry = act(state, cover).state;
    expect(pointAt(retry.board, 6).count).toBe(2);
    expect(retry.dice).toEqual([]);
  });

  it("cancels a backward cover even under Bulwark and spends Backstep", () => {
    const s = game({
      dice: [2, 3],
      reversing: true,
      shielded: { white: true, black: false },
      traps: { white: [], black: ["coldFeet"] },
    });
    place(s.board, "white", 8, 1);
    place(s.board, "white", 10, 1);
    const { state } = act(s, { type: "move", from: 8, to: 10, die: 2 });
    expect(state.board).toEqual(s.board);
    expect(state.reversing).toBe(false);
    expect(state.dice).toEqual([3]);
    expect(legalMoves(state).map((m) => m.to)).toEqual([5, 7]);
  });

  it("lets a player cover from the bar or with Quiet Step, and add to a pair", () => {
    const s = game({
      dice: [1, 3],
      cards: hand("white", "quietStep"),
      traps: { white: [], black: ["coldFeet"] },
    });
    s.board.bar.white = 1;
    place(s.board, "white", 23, 1);
    place(s.board, "white", 22, 1);
    place(s.board, "white", 20, 2);
    const entered = act(s, { type: "move", from: "bar", to: 23, die: 1 }).state;
    expect(pointAt(entered.board, 23).count).toBe(2);
    const covered = play(entered).state;
    expect(pointAt(covered.board, 22).count).toBe(2);
    const stacked = act(covered, { type: "move", from: 23, to: 20, die: 3 }).state;
    expect(pointAt(stacked.board, 20).count).toBe(3);
    expect(stacked.traps.black).toEqual(["coldFeet"]);
  });

  it("lets a hit through, then stops the cover on the last die", () => {
    const s = game({ dice: [2, 3], traps: { white: [], black: ["coldFeet"] } });
    place(s.board, "white", 8, 1);
    place(s.board, "white", 9, 1);
    place(s.board, "black", 6, 1);
    const hit = act(s, { type: "move", from: 8, to: 6, die: 2 }).state;
    expect(hit.board.bar.black).toBe(1);
    const after = act(hit, { type: "move", from: 9, to: 6, die: 3 }).state;
    expect(pointAt(after.board, 6)).toEqual({ owner: "white", count: 1 });
    expect(after.dice).toEqual([]);
    expect(end(after).state.current).toBe("black");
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
      { type: "splitOffer", index: 2 },
      { type: "choosePile", pile: "single" },
    ])
      expect(parse(command)).toEqual({ type: "command", command });
    for (const command of [
      { type: "playCard", point: 1, index: 4 },
      { type: "playCard", point: 24, to: 1, index: 0 },
      { type: "playCard", point: 1.5, to: 3, index: 1 },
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
          hand: ["sageSmoke", "shackles", "runaway"],
          deck: ["crackedDice"],
          discard: ["curseEater", "runaway"],
          offer: ["keenEye"],
        },
      },
      extraOffer: { white: false, black: true },
      hexes: { white: ["shackles", "crackedDice", "backstep"], black: ["runaway"] },
      runners: { white: null, black: 3 },
      running: 7,
    };
    const upgraded = upToDate(saved as unknown as Parameters<typeof upToDate>[0]);
    expect(upgraded.cards.white).toEqual({
      hand: ["tandem", "shackles", "coldFeet"],
      deck: ["coldFeet"],
      discard: ["bribe", "coldFeet"],
      offer: ["theCut"],
    });
    expect(upgraded.cut?.by).toBe("black");
    expect(upgraded.hexes.white).toEqual(["shackles", "backstep"]);
    expect(upgraded.hexes.black).toEqual([]);
    expect(upgraded.traps.white).toEqual([]);
    expect(upgraded).not.toHaveProperty("running");
    expect(upgraded).not.toHaveProperty("runners");
    expect(upToDate(upgraded)).toEqual(upgraded);
  });

  it("turns a saved Daredevil into Shackles of Greed and calls its bet off", () => {
    const legacy = game();
    const saved = {
      ...legacy,
      cards: { ...legacy.cards, white: { ...legacy.cards.white, hand: ["daredevil", "bribe"] } },
      dare: { white: 10, black: null },
    };
    const upgraded = upToDate(saved as unknown as Parameters<typeof upToDate>[0]);
    expect(upgraded.cards.white.hand).toEqual(["shackles", "bribe"]);
    expect(upgraded).not.toHaveProperty("dare");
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
