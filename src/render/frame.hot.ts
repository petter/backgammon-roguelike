import type { Camera, Scene, WebGLRenderer } from "three";

/**
 * The frame loop. The scene is drawn only when something asks for it, never just because
 * time has passed: a board nobody is touching costs nothing. Whatever changes what is on
 * screen says so, with `redraw` or `glow`, and the next frame of the display draws it once.
 *
 * This file runs every frame, so nothing in it may leave garbage behind.
 */

/** A glow waits this many milliseconds since the last frame: thirty frames a second. */
const GLOW_GAP = 1000 / 30 - 2;

const PICTURE = 1;
const SHADOWS = 2;
const NOW = 4;

let renderer: WebGLRenderer | null = null;
let scene: Scene | null = null;
let camera: Camera | null = null;
/** What the next frame owes, as a set of the flags above. */
let owed = 0;
let asked = false;
let drawnAt = Number.NEGATIVE_INFINITY;

function ask(): void {
  // Before there is a stage there is nothing to draw; it draws itself once it is there.
  if (asked || !renderer) return;
  asked = true;
  requestAnimationFrame(frame);
}

function draw(time: number): void {
  if (!renderer || !scene || !camera) return;
  // The shadow map is kept from frame to frame, and drawn again only for a frame in which
  // something that casts a shadow may have moved.
  renderer.shadowMap.needsUpdate = (owed & SHADOWS) !== 0;
  owed = 0;
  drawnAt = time;
  renderer.render(scene, camera);
}

function frame(time: number): void {
  asked = false;
  if (owed === 0) return;
  // A glow alone is in no hurry: it waits its turn, and is looked at again next frame.
  if ((owed & NOW) === 0 && time - drawnAt < GLOW_GAP) {
    ask();
    return;
  }
  draw(time);
  // Whatever is moving will have moved again by the next frame, and says so only after
  // this one has run. So the loop looks once more, and stops there if nothing is owed.
  ask();
}

/** Says what there is to draw. Until then nothing is. */
export function stageFrames(on: WebGLRenderer, of: Scene, through: Camera): void {
  renderer = on;
  scene = of;
  camera = through;
  on.shadowMap.autoUpdate = false;
  redraw();
}

/**
 * Something solid moved, appeared or went: the next frame draws the scene, shadows and
 * all. Asking many times before that frame costs one frame.
 */
export function redraw(): void {
  owed |= PICTURE | SHADOWS | NOW;
  ask();
}

/**
 * Only light laid on the board changed: a hint, a halo, the guide. Nothing that casts a
 * shadow moved, so the shadows are left as they are, and a slow pulse is smooth at thirty
 * frames a second, so that is as often as it is drawn.
 */
export function glow(): void {
  owed |= PICTURE;
  ask();
}

/**
 * Draws at once instead of at the next frame: for when the canvas has just been cleared by
 * a change of size, and would otherwise be shown empty for a frame. Before the first frame
 * there is nothing on show to lose, so that one comes in its own time.
 */
export function redrawNow(): void {
  if (drawnAt === Number.NEGATIVE_INFINITY) {
    redraw();
    return;
  }
  owed |= PICTURE | SHADOWS;
  draw(performance.now());
}
