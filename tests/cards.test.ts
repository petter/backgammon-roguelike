import { describe, expect, it } from "vitest";

import { emptyBoard, initialBoard, place } from "../src/core/board.ts";
import type { CardId } from "../src/core/cards.ts";
import {
  applyCommand,
  cardBlock,
  type GameEvent,
  GameError,
  type GameState,
  legalMoves,
} from "../src/core/game.ts";
import { createRng, rollDie } from "../src/core/rng.ts";
import { redactEvent, viewFor } from "../src/core/view.ts";
import { cards, game, hand } from "./helpers.ts";

const byValue = (a: number, b: number) => a - b;

const play = (state: GameState, index = 0) =>
  applyCommand(state, state.current, { type: "playCard", index });

const roll = (state: GameState) => applyCommand(state, state.current, { type: "roll" });

/** The two dice a plain roll from this RNG state shows. */
function pairFrom(seed: number): [number, number] {
  const rng = createRng(seed);
  return [rollDie(rng), rollDie(rng)];
}

/** The first RNG state whose roll satisfies `wanted`. */
function seedWhere(wanted: (pair: [number, number]) => boolean): number {
  for (let seed = 0; seed < 10_000; seed++) if (wanted(pairFrom(seed))) return seed;
  throw new Error("no such seed");
}

const doublesSeed = seedWhere(([a, b]) => a === b && a > 1);
const plainSeed = seedWhere(([a, b]) => a !== b && a > 1 && b > 1);

/** Black about to roll with the given hexes on them. */
function blackRolls(partial: Partial<GameState>): GameState {
  return game({ current: "black", phase: "roll", board: initialBoard(), ...partial });
}

const hexed = (black: GameState["hexes"]["black"]): GameState["hexes"] => ({
  white: [],
  black,
});

describe("hexes", () => {
  it("transfers half the high die to the caster's next roll, once", () => {
    const cast = play(game({ cards: hand("white", "leadWeight") }));
    expect(cast.state.hexes.black).toEqual(["leadWeight"]);
    expect(cast.events).toContainEqual({ type: "hexCast", player: "black", card: "leadWeight" });

    const [a, b] = pairFrom(plainSeed);
    const rolled = roll(blackRolls({ hexes: hexed(["leadWeight"]), rng: plainSeed }));
    const high = Math.max(a, b);
    expect(rolled.state.dice.toSorted(byValue)).toEqual(
      [Math.min(a, b), Math.ceil(high / 2)].toSorted(byValue),
    );
    const stolen = Math.floor(high / 2);
    expect(rolled.state.stolenPips.white).toBe(stolen);
    const payout = roll({ ...rolled.state, current: "white", phase: "roll", rng: plainSeed });
    expect(payout.state.dice).toEqual([a, b, stolen]);
    expect(payout.state.stolenPips.white).toBe(0);
    expect(rolled.state.hexes.black).toEqual([]);
    expect(rolled.events).toContainEqual({
      type: "hexStruck",
      player: "black",
      card: "leadWeight",
    });
  });

  it("Lead Weight on doubles lowers one of the four", () => {
    const [a] = pairFrom(doublesSeed);
    const rolled = roll(blackRolls({ hexes: hexed(["leadWeight"]), rng: doublesSeed }));
    expect(rolled.state.dice.toSorted(byValue)).toEqual([Math.ceil(a / 2), a, a, a]);
  });

  it("never pays a zero die on snake eyes", () => {
    const rng = seedWhere(([a, b]) => a === 1 && b === 1);
    const rolled = roll(blackRolls({ hexes: hexed(["leadWeight"]), rng }));
    expect(rolled.state.dice).toEqual([1, 1, 1, 1]);
    expect(rolled.state.stolenPips.white).toBe(0);
  });

  it("cannot be cast twice on the same player", () => {
    const state = game({ cards: hand("white", "leadWeight"), hexes: hexed(["leadWeight"]) });
    expect(cardBlock(state, "leadWeight", [])).toBe("They are already under Lead Weight");
    expect(() => play(state)).toThrow(GameError);
  });

  it("Cracked Dice keeps the lowest two of four and never makes doubles", () => {
    for (let seed = 0; seed < 200; seed++) {
      const { state, events } = roll(blackRolls({ hexes: hexed(["crackedDice"]), rng: seed }));
      const shown = events.find((e) => e.type === "diceRolled");
      if (shown?.type !== "diceRolled") throw new Error("no roll");
      expect(shown.dice).toHaveLength(4);
      expect(state.dice).toEqual(shown.dice.toSorted((x, y) => x - y).slice(0, 2));
      expect(state.hexes.black).toEqual([]);
    }
  });

  describe("Shackles of Greed", () => {
    it("taxes the highest die once per card, down to one, and stays", () => {
      const [a, b] = pairFrom(plainSeed);
      for (let count = 0; count <= 5; count++) {
        const held = Array.from({ length: count }, (): CardId => "charm");
        const { state } = roll(
          blackRolls({ hexes: hexed(["shackles"]), rng: plainSeed, cards: hand("black", ...held) }),
        );
        const taxed = Math.max(1, Math.max(a, b) - count);
        expect(state.dice.toSorted(byValue)).toEqual([Math.min(a, b), taxed].toSorted(byValue));
        expect(state.hexes.black).toEqual(["shackles"]);
      }
    });

    it("breaks on natural doubles, which are kept whole", () => {
      const [a] = pairFrom(doublesSeed);
      const { state, events } = roll(blackRolls({ hexes: hexed(["shackles"]), rng: doublesSeed }));
      expect(state.dice).toEqual([a, a, a, a]);
      expect(state.hexes.black).toEqual([]);
      expect(events).toContainEqual({ type: "hexLifted", player: "black", cards: ["shackles"] });
    });

    it("breaks when the shackled player hits the caster", () => {
      const board = emptyBoard();
      place(board, "black", 0, 1);
      place(board, "white", 3, 1);
      const state = game({ current: "black", board, dice: [3], hexes: hexed(["shackles"]) });
      const after = applyCommand(state, "black", { type: "move", from: 0, to: 3, die: 3 });
      expect(after.state.hexes.black).toEqual([]);
      expect(after.state.board.bar.white).toBe(1);
    });

    it("breaks when the shackled player hits with Quake", () => {
      const board = emptyBoard();
      place(board, "white", 20, 1);
      const state = game({
        current: "black",
        board,
        hexes: hexed(["shackles"]),
        cards: hand("black", "quake"),
      });
      expect(play(state).state.hexes.black).toEqual([]);
    });
  });

  describe("Backstep", () => {
    // Black moves towards 23, so backwards is towards 0.
    const board = () => {
      const b = emptyBoard();
      place(b, "black", 10, 2);
      place(b, "white", 20, 2);
      return b;
    };

    it("turns the first checker move backwards, and only the first", () => {
      const { state } = roll(blackRolls({ board: board(), hexes: hexed(["backstep"]) }));
      expect(state.reversing).toBe(true);
      const moves = legalMoves(state);
      expect(moves.length).toBeGreaterThan(0);
      for (const move of moves) expect(move.to).toBe(10 - move.die);
      const [first] = moves;
      if (!first) throw new Error("no move");
      const after = applyCommand(state, "black", { type: "move", ...first }).state;
      expect(after.reversing).toBe(false);
      for (const move of legalMoves(after))
        expect(move.to as number).toBeGreaterThan(move.from as number);
    });

    it("can hit going backwards", () => {
      const b = board();
      place(b, "white", 7, 1);
      const state = game({ current: "black", board: b, dice: [3, 5], reversing: true });
      expect(legalMoves(state)).toContainEqual({ player: "black", from: 10, to: 7, die: 3 });
    });

    it("waits until checkers on the bar have entered", () => {
      const b = board();
      b.bar.black = 1;
      const state = game({ current: "black", board: b, dice: [3, 5], reversing: true });
      const entry = legalMoves(state).find((move) => move.from === "bar");
      if (!entry) throw new Error("no entry");
      const after = applyCommand(state, "black", { type: "move", ...entry }).state;
      expect(after.reversing).toBe(true);
      for (const move of legalMoves(after))
        expect(move.to as number).toBeLessThan(move.from as number);
    });

    it("lapses when no checker can step back", () => {
      const b = emptyBoard();
      place(b, "black", 0, 2);
      const state = game({ current: "black", board: b, dice: [3, 5], reversing: true });
      expect(
        legalMoves(state)
          .map((m) => Number(m.to))
          .toSorted(byValue),
      ).toEqual([3, 5]);
    });

    it("is gone by the next turn even if unused", () => {
      const state = game({ current: "black", dice: [], reversing: true });
      expect(applyCommand(state, "black", { type: "endTurn" }).state.reversing).toBe(false);
    });
  });
});

describe("wards", () => {
  it("Iron Horseshoe blocks the next hex, then is gone", () => {
    let state = play(game({ cards: hand("white", "horseshoe") })).state;
    expect(state.wards.white).toEqual(["horseshoe"]);
    state = { ...state, current: "black", cards: hand("black", "leadWeight", "leadWeight") };
    const first = play(state);
    expect(first.state.hexes.white).toEqual([]);
    expect(first.state.wards.white).toEqual([]);
    expect(first.events).toContainEqual({
      type: "hexWarded",
      player: "white",
      card: "leadWeight",
      ward: "horseshoe",
    });
    expect(play(first.state).state.hexes.white).toEqual(["leadWeight"]);
  });

  it.each(["white", "black"] as const)(
    "Iron Horseshoe brings %s in for free without hitting or spending Backstep",
    (current) => {
      const board = emptyBoard();
      board.bar[current] = 2;
      const them = current === "white" ? "black" : "white";
      const entry = (die: number) => (current === "white" ? 24 - die : die - 1);
      place(board, them, entry(6), 1);
      place(board, them, entry(5), 2);
      const state = game({
        current,
        board,
        dice: [6],
        reversing: true,
        cards: hand(current, "horseshoe"),
      });
      const after = play(state).state;
      expect(after.board.bar[current]).toBe(1);
      expect(after.board.bar[them]).toBe(0);
      expect(after.board.points[entry(4)]).toEqual({ owner: current, count: 1 });
      expect(after.wards[current]).toEqual([]);
      expect(after.reversing).toBe(true);
      expect(after.dice).toEqual([6]);
      for (let die = 1; die <= 4; die++) place(board, them, entry(die), 1);
      expect(() => play(state)).toThrow("No entry without a hit");
    },
  );

  it("keeps a face-up Glass Mirror from an older game working", () => {
    const state = game({
      current: "black",
      cards: hand("black", "crackedDice"),
      wards: { white: ["mirror"], black: [] },
    });
    const { state: after, events } = play(state);
    expect(after.hexes).toEqual({ white: [], black: ["crackedDice"] });
    expect(after.wards.white).toEqual([]);
    expect(events).toContainEqual({ type: "hexCast", player: "black", card: "crackedDice" });
  });

  it("sets Glass Mirror secretly and reveals it once when a hex rebounds", () => {
    const set = play(game({ cards: hand("white", "mirror") })).state;
    expect(JSON.stringify(viewFor(set, "black"))).not.toContain("mirror");
    const cast = play({
      ...set,
      current: "black",
      cards: { ...set.cards, black: cards({ hand: ["leadWeight"] }) },
    });
    expect(cast.events).toContainEqual({ type: "trapSprung", player: "white", card: "mirror" });
    expect(cast.state.hexes.black).toEqual(["leadWeight"]);
    expect(cast.state.traps.white).toEqual([]);
    expect(cast.state.cards.white.discard).toEqual(["mirror"]);
  });

  it("a rebounding hex is stopped by the caster's horseshoe, but never by their mirror", () => {
    const blocked = play(
      game({
        current: "black",
        cards: hand("black", "backstep"),
        traps: { white: ["mirror"], black: [] },
        wards: { white: ["horseshoe"], black: ["horseshoe"] },
      }),
    ).state;
    expect(blocked.hexes).toEqual({ white: [], black: [] });
    expect(blocked.wards).toEqual({ white: ["horseshoe"], black: [] });

    const landed = play(
      game({
        current: "black",
        cards: hand("black", "backstep"),
        traps: { white: ["mirror"], black: ["mirror"] },
      }),
    ).state;
    expect(landed.hexes.black).toEqual(["backstep"]);
    expect(landed.traps.black).toEqual(["mirror"]);
  });

  it("cannot stand twice", () => {
    const state = game({ wards: { white: ["mirror"], black: [] } });
    expect(cardBlock(state, "mirror", [])).toBe("You already have Glass Mirror set");
    expect(cardBlock(state, "horseshoe", [])).toBeNull();
  });

  describe("Sage Smoke", () => {
    it("lifts the oldest hex before rolling", () => {
      const state = blackRolls({
        hexes: hexed(["crackedDice", "leadWeight"]),
        cards: hand("black", "sageSmoke"),
      });
      const after = play(state).state;
      expect(after.hexes.black).toEqual(["leadWeight"]);
      expect(after.phase).toBe("roll");
    });

    it("lifts a Backstep that is biting now", () => {
      const state = game({
        current: "black",
        dice: [2, 3],
        reversing: true,
        cards: hand("black", "sageSmoke"),
      });
      expect(play(state).state.reversing).toBe(false);
    });

    it("gives an exact two when clear, even after spending the last die", () => {
      const state = game({ cards: hand("white", "sageSmoke") });
      expect(play(state).state.dice).toEqual([2]);
      expect(play({ ...state, dice: [2, 5] }).state.dice).toEqual([2, 5, 2]);
    });

    it("lifts a biting Backstep without touching one that rebounded this turn", () => {
      const state = game({
        reversing: true,
        hexes: { white: ["backstep"], black: [] },
        cards: hand("white", "sageSmoke"),
      });
      const after = play(state).state;
      expect(after.reversing).toBe(false);
      expect(after.hexes.white).toEqual(["backstep"]);
    });

    it("has nothing to do before rolling when no hex is on you", () => {
      expect(cardBlock(game({ phase: "roll" }), "sageSmoke", [])).toBe(
        "You have no hex. Play after rolling",
      );
    });
  });

  describe("Curse Eater", () => {
    it("before rolling, lifts every hex without changing the roll", () => {
      const state = blackRolls({
        hexes: hexed(["leadWeight", "shackles"]),
        cards: hand("black", "curseEater"),
        rng: plainSeed,
      });
      const eaten = play(state).state;
      expect(eaten.hexes.black).toEqual([]);
      expect(roll(eaten).state.dice).toEqual(pairFrom(plainSeed));
    });

    it("prioritizes your own hexes including a live Backstep", () => {
      const state = game({
        dice: [4, 2],
        reversing: true,
        hexes: { white: ["shackles"], black: ["leadWeight"] },
        cards: hand("white", "curseEater"),
      });
      const after = play(state).state;
      expect(after.hexes.white).toEqual([]);
      expect(after.reversing).toBe(false);
      expect(after.hexes.black).toEqual(["leadWeight"]);
      expect(after.dice).toEqual([4, 2]);
    });

    it("can give up their oldest hex after rolling for a six, without making doubles", () => {
      const state = game({
        dice: [6],
        hexes: hexed(["shackles", "backstep"]),
        cards: hand("white", "curseEater"),
      });
      expect(() => play({ ...state, phase: "roll" })).toThrow("Play after rolling");
      const { state: after, events } = play(state);
      expect(after.hexes.black).toEqual(["backstep"]);
      expect(after.dice).toEqual([6, 6]);
      expect(events).toContainEqual({ type: "hexLifted", player: "black", cards: ["shackles"] });
    });

    it("needs a hex to eat", () => {
      expect(cardBlock(game(), "curseEater", [])).toBe("Curse Eater needs a hex on either player");
    });
  });
});

describe("traps", () => {
  it("are set face down: announced without a name to the opponent, kept out of the discard", () => {
    const { state, events } = play(game({ cards: hand("white", "looseBoard") }));
    expect(state.traps.white).toEqual(["looseBoard"]);
    expect(state.cards.white.discard).toEqual([]);
    expect(events).toEqual([{ type: "trapSet", player: "white", card: "looseBoard" }]);
    const seen = events.map((event) => redactEvent(event, "black"));
    expect(seen).toEqual([{ type: "trapSet", player: "white", card: null }]);
    expect(JSON.stringify(viewFor(state, "black"))).not.toContain("looseBoard");
    expect(viewFor(state, "black").counts.white.traps).toBe(1);
    expect(viewFor(state, "white").traps).toEqual(["looseBoard"]);
  });

  it("are limited to two, of different kinds", () => {
    expect(cardBlock(game(), "counterpunch", ["counterpunch"])).toBe(
      "You already have Counterpunch set",
    );
    expect(cardBlock(game(), "counterpunch", ["looseBoard"])).toBeNull();
    expect(cardBlock(game(), "mirror", ["looseBoard", "counterpunch"])).toContain("only 2 traps");
  });

  it("Loose Board replaces the two bonus moves with one single step, then discards", () => {
    const [a] = pairFrom(doublesSeed);
    const state = blackRolls({ rng: doublesSeed, traps: { white: ["looseBoard"], black: [] } });
    const { state: after, events } = roll(state);
    expect(after.dice).toEqual([a, a, 1]);
    expect(after.traps.white).toEqual([]);
    expect(after.cards.white.discard).toEqual(["looseBoard"]);
    expect(events).toContainEqual({ type: "trapSprung", player: "white", card: "looseBoard" });
  });

  it("Loose Board also springs on doubles made by Second Wind, still breaking Shackles", () => {
    const state = game({
      current: "black",
      dice: [6, 2],
      rng: doublesSeed,
      hexes: hexed(["shackles"]),
      cards: hand("black", "reroll"),
      traps: { white: ["looseBoard"], black: [] },
    });
    const after = play(state).state;
    expect(after.dice).toEqual([...pairFrom(doublesSeed), 1]);
    expect(after.hexes.black).toEqual([]);
  });

  it("Loose Board springs only if Lucky Charm matches the last die", () => {
    const state = game({
      rng: 4,
      current: "black",
      dice: [2, 6],
      cards: hand("black", "charm"),
      traps: { white: ["looseBoard"], black: [] },
    });
    expect(play(state).state.traps.white).toEqual(["looseBoard"]);
    expect(play({ ...state, dice: [6] }).state.dice).toEqual([6, 6, 1]);
  });

  it("Loose Board waits through rolls that are not doubles", () => {
    const state = blackRolls({ rng: plainSeed, traps: { white: ["looseBoard"], black: [] } });
    expect(roll(state).state.traps.white).toEqual(["looseBoard"]);
  });

  describe("Counterpunch", () => {
    const board = () => {
      const b = emptyBoard();
      place(b, "black", 0, 2);
      place(b, "white", 3, 1);
      return b;
    };

    it("sends the hitter to the bar too", () => {
      const state = game({
        current: "black",
        board: board(),
        dice: [3, 1],
        traps: { white: ["counterpunch"], black: [] },
      });
      const { state: after, events } = applyCommand(state, "black", {
        type: "move",
        from: 0,
        to: 3,
        die: 3,
      });
      expect(after.board.bar).toEqual({ white: 1, black: 1 });
      expect(after.board.points[3]).toEqual({ owner: null, count: 0 });
      expect(after.traps.white).toEqual([]);
      expect(
        events.filter((e): e is Extract<GameEvent, { type: "hit" }> => e.type === "hit"),
      ).toEqual([
        { type: "hit", player: "white", point: 3 },
        { type: "hit", player: "black", point: 3 },
      ]);
    });

    it.each([
      { dice: [3, 1], protectedByShield: true },
      { dice: [3], protectedByShield: false },
    ])(
      "holds off against a protected or last-die hit with $dice",
      ({ dice, protectedByShield }) => {
        const state = game({
          current: "black",
          board: board(),
          dice,
          shielded: { white: false, black: protectedByShield },
          traps: { white: ["counterpunch"], black: [] },
        });
        const after = applyCommand(state, "black", { type: "move", from: 0, to: 3, die: 3 }).state;
        expect(after.board.bar).toEqual({ white: 1, black: 0 });
        expect(after.traps.white).toEqual(["counterpunch"]);
      },
    );
  });
});
