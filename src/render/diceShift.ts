/**
 * How thrown dice turn into the dice that are played, when something changes them as they
 * land: a hex lowering one, Loose Board taking one from doubles.
 */
export interface DiceShift {
  /**
   * For each thrown die, in order: the faces it rolls through, one pip at a time, from the
   * value thrown to the value played, and the index among the played dice it ends as. Null
   * when the die is dropped.
   */
  thrown: Array<{ faces: number[]; end: number } | null>;
  /** Indices among the played dice of dice that are not thrown but appear. */
  added: number[];
}

/** One pip at a time from `from` to `to`, both included. */
function pipsBetween(from: number, to: number): number[] {
  const step = to < from ? -1 : 1;
  const faces = [from];
  for (let value = from; value !== to; value += step) faces.push(value + step);
  return faces;
}

/** A lowered die stays where it fell. Played dice beyond the thrown ones appear after them. */
export function planShift(thrown: number[], played: number[]): DiceShift {
  return {
    thrown: thrown.map((value, end) => {
      const to = played[end];
      return to === undefined ? null : { faces: pipsBetween(value, to), end };
    }),
    added: played.map((_, end) => end).slice(thrown.length),
  };
}
