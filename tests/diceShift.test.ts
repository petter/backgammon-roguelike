import { describe, expect, it } from "vitest";

import { planShift } from "../src/render/diceShift.ts";

describe("planShift", () => {
  it("rolls a lowered die down a pip and leaves the other alone", () => {
    // One card held under Shackles turns 6-5 into two fives.
    expect(planShift([6, 5], [5, 5])).toEqual({
      thrown: [
        { faces: [6, 5], end: 0 },
        { faces: [5], end: 1 },
      ],
      added: [],
    });
  });

  it("rolls through every pip when a die drops by more than one", () => {
    // Two cards in hand under Shackles.
    expect(planShift([6, 2], [4, 2]).thrown).toEqual([
      { faces: [6, 5, 4], end: 0 },
      { faces: [2], end: 1 },
    ]);
  });

  it("drops the two high dice under Cracked Dice", () => {
    expect(planShift([6, 3, 2, 4], [2, 3], 2)).toEqual({
      thrown: [null, { faces: [3], end: 1 }, { faces: [2], end: 0 }, null],
      added: [],
    });
  });

  it("brings in a bonus die", () => {
    expect(planShift([4, 1], [4, 1, 6])).toEqual({
      thrown: [
        { faces: [4], end: 0 },
        { faces: [1], end: 1 },
      ],
      added: [2],
    });
  });

  it("still rolls a lowered die down when an added die shows what it was thrown as", () => {
    // Shackles on a 1-3, then a three banked by Lead Weight arrives.
    expect(planShift([1, 3], [1, 2, 3])).toEqual({
      thrown: [
        { faces: [1], end: 0 },
        { faces: [3, 2], end: 1 },
      ],
      added: [2],
    });
  });

  it("drops both high dice even when the banked die matches one", () => {
    expect(planShift([1, 2, 3, 6], [1, 2, 3], 2)).toEqual({
      thrown: [{ faces: [1], end: 0 }, { faces: [2], end: 1 }, null, null],
      added: [2],
    });
  });

  it("rolls a die of lowered doubles down, the other moves of the doubles appearing", () => {
    // Lead Weight on a rolled 6-6.
    expect(planShift([6, 6], [3, 6, 6, 6])).toEqual({
      thrown: [
        { faces: [6, 5, 4, 3], end: 0 },
        { faces: [6], end: 1 },
      ],
      added: [2, 3],
    });
  });
});
