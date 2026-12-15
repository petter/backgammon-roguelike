import { describe, expect, it } from "vitest";

import { bitesRoll, rollBitten, throwFor } from "../src/app/diceRolls.ts";
import { initialBoard } from "../src/core/board.ts";
import type { HexId } from "../src/core/cards.ts";
import { applyCommand, type GameEvent } from "../src/core/game.ts";
import { game, hand } from "./helpers.ts";

/** Rolls for white under `hexes`, trying seeds until `wanted` holds for the roll. */
function rollUnder(hexes: HexId[], wanted: (dice: number[]) => boolean) {
  for (let rng = 1; rng < 500; rng++) {
    const state = game({
      board: initialBoard(),
      phase: "roll",
      cards: hand("white", "chisel"),
      rng,
      hexes: { white: hexes, black: [] },
    });
    const { events } = applyCommand(state, "white", { type: "roll" });
    const rolled = events.find((event) => event.type === "diceRolled");
    if (rolled?.type === "diceRolled" && wanted(rolled.dice)) return { events, rolled };
  }
  throw new Error("no such roll");
}

describe("rollBitten", () => {
  it("finds the die Lead Weight lowers on a throw that was not doubles", () => {
    const { events, rolled } = rollUnder(["leadWeight"], ([a, b]) => a !== b);
    const bitten = rollBitten(events, rolled);
    expect(bitten?.type).toBe("diceChanged");
    expect(Math.max(...(bitten?.dice ?? []))).toBe(Math.max(...rolled.dice) - 1);
    expect(bitten && bitesRoll(events, bitten)).toBe(true);
  });

  it("finds the lowered die Shackles of Greed leave on a throw that was not doubles", () => {
    const { events, rolled } = rollUnder(["shackles"], ([a, b]) => a !== b);
    const bitten = rollBitten(events, rolled);
    expect(Math.max(...(bitten?.dice ?? []))).toBe(Math.max(...rolled.dice) - 1);
    expect(bitten && bitesRoll(events, bitten)).toBe(true);
  });

  it("sees through Shackles breaking on doubles to the die Lead Weight lowers", () => {
    const { events, rolled } = rollUnder(["shackles", "leadWeight"], (dice) => dice.length === 4);
    expect(events.some((event) => event.type === "hexLifted")).toBe(true);
    const bitten = rollBitten(events, rolled);
    expect(bitten && bitesRoll(events, bitten)).toBe(true);
  });

  it("finds nothing when no hex changes the roll", () => {
    const { events, rolled } = rollUnder([], () => true);
    expect(rollBitten(events, rolled)).toBeNull();
  });

  it("leaves a card's later change to be thrown again", () => {
    const rolled: GameEvent = { type: "diceRolled", player: "white", dice: [6, 5] };
    const events: GameEvent[] = [
      rolled,
      { type: "cardPlayed", player: "white", card: "leadWeight" },
      { type: "diceChanged", player: "white", dice: [5, 5], doubled: false },
    ];
    expect(rollBitten(events, rolled)).toBeNull();
    expect(bitesRoll(events, events[2]!)).toBe(false);
  });

  it("throws a bitten roll once, landing as thrown and then changing", () => {
    const { events, rolled } = rollUnder(["leadWeight"], ([a, b]) => a !== b);
    const bitten = rollBitten(events, rolled);
    expect(throwFor(events, rolled)).toEqual({
      thrown: rolled.dice,
      played: bitten?.dice,
    });
    expect(bitten && throwFor(events, bitten)).toBeNull();
  });

  it("distinguishes a Runaway mark from a change to the throw", () => {
    const { events, rolled } = rollUnder(["runaway"], (dice) => dice.length === 4);
    expect(throwFor(events, rolled)).toEqual({ thrown: rolled.dice });
  });

  it("resolves Loose Board in the original throw", () => {
    const rolled: GameEvent = { type: "diceRolled", player: "white", dice: [4, 4, 4, 4] };
    const changed: GameEvent = {
      type: "diceChanged",
      player: "white",
      dice: [4, 4, 4],
      doubled: false,
    };
    const events: GameEvent[] = [
      rolled,
      { type: "trapSprung", player: "black", card: "looseBoard" },
      changed,
    ];
    expect(throwFor(events, rolled)?.played).toEqual(changed.dice);
    expect(throwFor(events, changed)).toBeNull();
  });
});
