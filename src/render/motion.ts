import { gsap } from "gsap";

import { glow, redraw } from "./frame.hot.ts";

/**
 * Every animation of the 3D scene starts here, and nowhere else in `render/`: the scene is
 * drawn only when asked (see `frame.hot.ts`), and an animation started through this file
 * asks on every step it takes. One started with GSAP directly would run unseen.
 */

type Mark = () => void;

/** The same animation, also asking for a frame each time it moves on. */
function marked<V extends gsap.TweenVars | gsap.TimelineVars>(vars: V, mark: Mark): V {
  const own = vars.onUpdate as Mark | undefined;
  if (!own) return { ...vars, onUpdate: mark };
  return {
    ...vars,
    onUpdate() {
      own();
      mark();
    },
  };
}

/** Moves something solid, such as a checker: each step redraws the scene and its shadows. */
export function move(target: gsap.TweenTarget, vars: gsap.TweenVars): gsap.core.Tween {
  return gsap.to(target, marked(vars, redraw));
}

/** A run of such moves, one after another or side by side. */
export function moves(vars: gsap.TimelineVars = {}): gsap.core.Timeline {
  return gsap.timeline(marked(vars, redraw));
}

/**
 * Changes light laid on the board, such as a hint's strength: each step redraws the scene
 * without its shadows, at most thirty times a second. Not for anything that casts a shadow.
 */
export function shine(target: gsap.TweenTarget, vars: gsap.TweenVars): gsap.core.Tween {
  return gsap.to(target, marked(vars, glow));
}

/** A run of such changes. */
export function shines(vars: gsap.TimelineVars = {}): gsap.core.Timeline {
  return gsap.timeline(marked(vars, glow));
}

/** Stops every animation of these things where it is. */
export function halt(targets: gsap.TweenTarget): void {
  gsap.killTweensOf(targets);
}

/** An easing curve by its GSAP name, to be worked out once and kept. */
export function easing(name: string): (progress: number) => number {
  return gsap.parseEase(name);
}
