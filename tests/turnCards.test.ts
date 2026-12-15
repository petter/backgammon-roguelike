import { describe, expect, it } from "vitest";

import { emptyBoard, place } from "../src/core/board.ts";
import { applyCommand, cardBlock, type GameState } from "../src/core/game.ts";
import { game, hand } from "./helpers.ts";

const play = (state: GameState) =>
  applyCommand(state, state.current, { type: "playCard", index: 0 });

describe("dice, tactic and wild cards", () => {
  it("Chisel splits the highest die, never into doubles", () => {
    expect(play(game({ dice: [5, 2], cards: hand("white", "chisel") })).state.dice).toEqual([
      3, 2, 2,
    ]);
    expect(play(game({ dice: [6], cards: hand("white", "chisel") })).state.dice).toEqual([3, 3]);
    expect(cardBlock(game({ dice: [1, 1] }), "chisel", [])).toBe("Chisel cannot split a 1");
  });

  it("Flip the Bones turns each die over and keeps the count", () => {
    expect(
      play(game({ dice: [6, 2, 4, 1], cards: hand("white", "flipBones") })).state.dice,
    ).toEqual([1, 5, 3, 6]);
    expect(play(game({ dice: [1, 2], cards: hand("white", "flipBones") })).state.dice).toEqual([
      6, 5,
    ]);
    expect(play(game({ dice: [1, 1], cards: hand("white", "flipBones") })).state.dice).toEqual([
      6, 6,
    ]);
    expect(cardBlock(game({ dice: [1, 6] }), "flipBones", [])).toBe(
      "Flipping these dice would change nothing",
    );
  });

  it("Quiet Step moves the rearmost checker one point without a die", () => {
    const board = emptyBoard();
    place(board, "white", 20, 1);
    place(board, "white", 5, 2);
    const after = play(game({ board, dice: [4], cards: hand("white", "quietStep") })).state;
    expect(after.board.points[19]).toEqual({ owner: "white", count: 1 });
    expect(after.dice).toEqual([4]);
  });

  it("Quiet Step works from black's side and will not step onto an enemy", () => {
    const board = emptyBoard();
    place(board, "black", 2, 1);
    expect(
      play(game({ current: "black", board, cards: hand("black", "quietStep") })).state.board
        .points[3],
    ).toEqual({ owner: "black", count: 1 });
    place(board, "white", 3, 1);
    expect(cardBlock(game({ current: "black", board }), "quietStep", [])).toBe(
      "Quiet Step has no room: your rearmost checker cannot step forward",
    );
  });

  it("Coin Toss adds a die on heads and takes the lowest on tails", () => {
    const outcomes = new Set<boolean>();
    for (let seed = 0; seed < 40; seed++) {
      const { state, events } = play(
        game({ dice: [2, 5], rng: seed, cards: hand("white", "coinToss") }),
      );
      const flip = events.find((e) => e.type === "coinFlipped");
      if (flip?.type !== "coinFlipped") throw new Error("no flip");
      outcomes.add(flip.heads);
      if (flip.heads) expect(state.dice.length).toBeGreaterThanOrEqual(3);
      else expect(state.dice).toEqual([5]);
    }
    expect(outcomes).toEqual(new Set([true, false]));
  });
});
