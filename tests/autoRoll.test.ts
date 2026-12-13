import { describe, expect, it } from "vitest";

import { rollsByItself } from "../src/app/autoRoll.ts";
import { viewFor } from "../src/core/view.ts";
import { game, hand } from "./helpers.ts";

describe("rollsByItself", () => {
  it("throws the dice when nothing in hand can be played before the roll", () => {
    const state = game({ phase: "roll", cards: hand("white", "leadWeight", "tandem") });
    expect(rollsByItself(viewFor(state, "white"))).toBe(true);
  });

  it("throws even with a hex waiting", () => {
    const state = game({
      phase: "roll",
      hexes: { white: ["leadWeight"], black: [] },
      cards: hand("white", "tandem"),
    });
    expect(rollsByItself(viewFor(state, "white"))).toBe(true);
  });

  it("never rolls for the other player, or outside the roll", () => {
    expect(rollsByItself(viewFor(game({ phase: "roll" }), "black"))).toBe(false);
    expect(rollsByItself(viewFor(game({ phase: "pick" }), "white"))).toBe(false);
  });

  it("waits for both calls in The Cut", () => {
    for (const phase of ["split", "choose"] as const)
      expect(rollsByItself(viewFor(game({ phase }), "white"))).toBe(false);
  });
});
