import { describe, expect, it } from "vitest";

import { emptyBoard, place } from "../src/core/board.ts";
import type { CardId } from "../src/core/cards.ts";
import { applyCommand, cardBlock, GameError, type GameState } from "../src/core/game.ts";
import { viewFor } from "../src/core/view.ts";
import { cards, game, hand } from "./helpers.ts";

const play = (state: GameState) =>
  applyCommand(state, state.current, { type: "playCard", index: 0 });

describe("dice, tactic, tempo and wild cards", () => {
  it("Chisel adds one pip before splitting, even on a single one", () => {
    expect(play(game({ dice: [5, 2], cards: hand("white", "chisel") })).state.dice).toEqual([
      3, 3, 2,
    ]);
    expect(play(game({ dice: [6], cards: hand("white", "chisel") })).state.dice).toEqual([4, 3]);
    expect(play(game({ dice: [1], cards: hand("white", "chisel") })).state.dice).toEqual([1, 1]);
  });

  it("Flip the Bones turns over just the two lowest dice", () => {
    expect(
      play(game({ dice: [6, 2, 4, 1], cards: hand("white", "flipBones") })).state.dice,
    ).toEqual([6, 5, 4, 6]);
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

  it("Quiet Step moves the back checker to the furthest ally within eight, for free", () => {
    const board = emptyBoard();
    place(board, "white", 20, 1);
    place(board, "white", 19, 1);
    place(board, "white", 12, 1);
    place(board, "white", 11, 2);
    const after = play(game({ board, dice: [4], cards: hand("white", "quietStep") })).state;
    expect(after.board.points[12]).toEqual({ owner: "white", count: 2 });
    expect(after.board.points[20]?.count).toBe(0);
    expect(after.dice).toEqual([4]);
  });

  it("Quiet Step works from black's side and will not step onto an enemy", () => {
    const board = emptyBoard();
    place(board, "black", 2, 1);
    place(board, "black", 3, 1);
    expect(
      play(game({ current: "black", board, cards: hand("black", "quietStep") })).state.board
        .points[3],
    ).toEqual({ owner: "black", count: 2 });
    place(board, "white", 3, 1);
    expect(cardBlock(game({ current: "black", board }), "quietStep", [])).toBe(
      "Your back checker needs an ally within 8 points ahead",
    );
  });

  it("Keen Eye waits for two spaces, then lets you pick twice from one offer", () => {
    const deck: CardId[] = ["loaded", "shield", "quake", "charm"];
    let state = play(
      game({
        dice: [],
        cards: { white: cards({ hand: ["keenEye"], deck }), black: cards() },
      }),
    ).state;
    expect(state.extraOffer.white).toBe(true);
    state = applyCommand(state, "white", { type: "endTurn" }).state;
    state = { ...state, phase: "move", dice: [] };
    const full = { ...state.cards.white, hand: Array.from({ length: 5 }, (): CardId => "charm") };
    const skipped = applyCommand({ ...state, cards: { ...state.cards, white: full } }, "black", {
      type: "endTurn",
    }).state;
    expect(skipped.cards.white.offer).toEqual([]);
    expect(skipped.extraOffer.white).toBe(true);
    const four = { ...full, hand: full.hand.slice(1) };
    const ordinary = applyCommand({ ...state, cards: { ...state.cards, white: four } }, "black", {
      type: "endTurn",
    }).state;
    expect(ordinary.cards.white.offer).toHaveLength(3);
    expect(ordinary.extraOffer.white).toBe(true);
    const offered = applyCommand(state, "black", { type: "endTurn" }).state;
    expect(offered.cards.white.offer).toEqual(deck.toReversed());
    expect(offered.extraOffer.white).toBe(false);
    const pick = (s: GameState) => applyCommand(s, "white", { type: "pickCard", index: 1 }).state;
    const first = pick(offered);
    expect(first.phase).toBe("pick");
    expect(first.cards.white.offer).toEqual(["charm", "shield", "loaded"]);
    expect(viewFor(first, "black").offer).toEqual([]);
    const second = pick(first);
    expect(second.phase).toBe("roll");
    expect(second.cards.white.hand).toEqual(["quake", "shield"]);
    expect(second.cards.white.discard).toEqual(["keenEye", "charm", "loaded"]);
    expect(() => pick(second)).toThrow(GameError);
  });

  it("Coin Toss adds two fours on heads and takes the lowest on tails", () => {
    const outcomes = new Set<boolean>();
    for (let seed = 0; seed < 40; seed++) {
      const { state, events } = play(
        game({ dice: [2, 5], rng: seed, cards: hand("white", "coinToss") }),
      );
      const flip = events.find((e) => e.type === "coinFlipped");
      if (flip?.type !== "coinFlipped") throw new Error("no flip");
      outcomes.add(flip.heads);
      if (flip.heads) expect(state.dice).toEqual([2, 5, 4, 4]);
      else expect(state.dice).toEqual([5]);
    }
    expect(outcomes).toEqual(new Set([true, false]));
  });
});
