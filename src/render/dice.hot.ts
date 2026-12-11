import { MathUtils, type Object3D, type Quaternion, Vector3 } from "three";

/** A die as its animation sees it. */
export interface HeldDie {
  /** Moves and tumbles as simulated. */
  body: Object3D;
  /** The faces it shows while held: the value thrown, then each pip it rolls to. */
  faces: number[];
  /** Its index among the dice played, or null when it is dropped while held. */
  end: number | null;
  /** Whether it was not thrown but appears while held. */
  added: boolean;
}

/** One die's way from the board to the camera, and on to its slot at the top of the screen. */
export interface Leg {
  from: Vector3;
  fromTurn: Quaternion;
  near: Vector3;
  /** Held, showing each of the die's faces in turn. */
  nearTurns: Quaternion[];
  nearScale: number;
  slot: Vector3;
  slotTurn: Quaternion;
  slotScale: number;
}

type Ease = (progress: number) => number;

/** Dice being shown off, and how far along each part of the show is. */
export interface DiceShow {
  dice: HeldDie[];
  /** One per die, in the same order; empty until the dice have landed. */
  legs: Leg[];
  /** Each from 0 to 1, except `shift`, which counts the pips rolled over. */
  rise: number;
  sway: number;
  shift: number;
  leave: number;
  /** A turn to work in, so none is made per frame. */
  turn: Quaternion;
  /** How a die rolls over to its next face, pops in, and shrinks away. */
  roll: Ease;
  pop: Ease;
  drop: Ease;
}

const VERTICAL = new Vector3(0, 1, 0);

/**
 * Places the thrown dice at one step of the simulation: `frames` holds each one's position
 * and turn, seven numbers a step. Dice added while held are not on the board.
 */
export function poseDice(dice: HeldDie[], frames: Float32Array[], step: number): void {
  const offset = step * 7;
  for (let i = 0; i < frames.length; i++) {
    const body = dice[i]?.body;
    const path = frames[i];
    if (!body || !path) continue;
    body.position.fromArray(path, offset);
    body.quaternion.fromArray(path, offset + 3);
  }
}

/** The held turn of a die partway through rolling over its faces. */
function heldTurn(show: DiceShow, leg: Leg): Quaternion {
  const top = leg.nearTurns.length - 1;
  const k = Math.min(show.shift, top);
  const from = Math.floor(k);
  const a = leg.nearTurns[from] ?? leg.slotTurn;
  const b = leg.nearTurns[Math.min(from + 1, top)] ?? a;
  return show.turn.slerpQuaternions(a, b, show.roll(k - from));
}

/** Places the dice on their way up to the camera, held there, changing, or flying off. */
export function drawDice(show: DiceShow): void {
  for (let i = 0; i < show.dice.length; i++) {
    const die = show.dice[i];
    const leg = show.legs[i];
    if (!die || !leg) continue;
    const { body } = die;
    if (show.leave > 0) {
      if (die.end === null) continue;
      body.position.lerpVectors(leg.near, leg.slot, show.leave);
      body.quaternion.slerpQuaternions(heldTurn(show, leg), leg.slotTurn, show.leave);
      body.scale.setScalar(MathUtils.lerp(leg.nearScale, leg.slotScale, show.leave));
      continue;
    }
    if (die.added) {
      const grow = Math.min(show.shift, 1);
      body.visible = grow > 0;
      body.quaternion.copy(heldTurn(show, leg));
      body.scale.setScalar(leg.nearScale * show.pop(grow));
      continue;
    }
    body.position.lerpVectors(leg.from, leg.near, show.rise);
    body.quaternion.slerpQuaternions(leg.fromTurn, heldTurn(show, leg), show.rise);
    let scale = MathUtils.lerp(1, leg.nearScale, show.rise);
    if (die.end === null) {
      // Dropped: it shrinks away.
      const gone = Math.min(show.shift, 1);
      scale *= 1 - show.drop(gone);
      body.visible = gone < 1;
    } else if (die.faces.length > 1 && show.shift < die.faces.length - 1) {
      // A small hop as it rolls over to the next face.
      scale *= 1 + 0.12 * Math.sin((show.shift % 1) * Math.PI);
    }
    body.scale.setScalar(Math.max(scale, 0));
    // A half turn that unwinds on the way up, then a gentle sway while held.
    const direction = i % 2 === 0 ? 1 : -1;
    const angle = (1 - show.rise) * Math.PI * direction + Math.sin(show.sway * Math.PI * 2) * 0.1;
    body.quaternion.premultiply(show.turn.setFromAxisAngle(VERTICAL, angle));
  }
}
