import { MathUtils, type Object3D } from "three";

const CONTACT_OPACITY = 0.55;
/** Height above its rest at which a lifted checker's contact shadow has faded out. */
const CONTACT_FADE = 0.25;

/** A checker's contact shadow: a dark disc with a strength of its own. */
export interface ContactShadow {
  material: { opacity: number };
}

/**
 * Fades a checker's contact shadow as the checker lifts off the surface below it. Runs
 * for every checker in every frame that is drawn.
 */
export function fadeContact(shadow: ContactShadow, checker: Object3D): void {
  const rest = checker.userData.rest as { y: number };
  const lift = checker.position.y - rest.y;
  shadow.material.opacity = CONTACT_OPACITY * MathUtils.clamp(1 - lift / CONTACT_FADE, 0, 1);
}
