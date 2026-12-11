import type { Object3D } from "three";

/** A light whose strength swings between two levels with the pulse. */
export interface PulsedLight {
  material: { opacity: number };
  high: number;
  low: number;
}

/** The one slow pulse every hint on the board shares, so they draw the eye without flickering. */
export interface HintPulse {
  /** Where the pulse is: 0 at its brightest, 1 at its dimmest. Animated from outside. */
  at: number;
  lights: PulsedLight[];
  /** The rings round checkers that can leave, which also swell and settle with the pulse. */
  rings: Object3D[];
  ringSmall: number;
  ringLarge: number;
  /** What the rings are scaled by on top: less on a narrow screen. */
  ringFit: number;
  /** Whether the rings swell at all; not for a player who asks for less motion. */
  swells: boolean;
}

/** Sets the rings to the size the pulse is at. */
export function sizeRings(pulse: HintPulse): void {
  const swell = pulse.swells ? pulse.at : 0;
  const scale = (pulse.ringSmall + (pulse.ringLarge - pulse.ringSmall) * swell) * pulse.ringFit;
  for (let i = 0; i < pulse.rings.length; i++) pulse.rings[i]?.scale.setScalar(scale);
}

/** Moves every hint to where the pulse is. Runs on each step of the pulse. */
export function beatHints(pulse: HintPulse): void {
  for (let i = 0; i < pulse.lights.length; i++) {
    const light = pulse.lights[i];
    if (light) light.material.opacity = light.high + (light.low - light.high) * pulse.at;
  }
  sizeRings(pulse);
}
