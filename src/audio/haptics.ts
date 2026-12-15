/**
 * Every buzz in the game, beside the sounds in sfx.ts: the same moments, the same delays,
 * so a checker is felt the instant it is heard landing.
 *
 * Android buzzes through `navigator.vibrate`, any time and in any pattern. Safari on iPhone
 * has no vibration at all; its one haptic is the tick of a native switch toggled by a real
 * finger (since iOS 26.5, toggling it from script does nothing). So on iPhone, `tapTicks`
 * lays an unseen switch over the board, and the cues below are quiet.
 *
 * All are no-ops while turned off, before the player has pressed anything, or where the
 * device has no haptics.
 */

const KEY = "haptics";

/** Milliseconds: a number is one buzz, a list alternates buzz and pause. */
type Pattern = number | number[];

const PATTERN = {
  select: 8,
  land: 12,
  bearOff: [12, 45, 20],
  hit: [35, 40, 55],
  denied: [14, 60, 14],
  yourTurn: [10, 70, 16],
  victory: [30, 60, 30, 60, 90],
  defeat: [70, 110, 120],
} satisfies Record<string, Pattern>;

interface HapticNavigator {
  vibrate?: (pattern: Pattern) => boolean;
  userActivation?: { hasBeenActive: boolean };
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
}

function nav(): HapticNavigator | null {
  return typeof navigator === "undefined" ? null : navigator;
}

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Safari on iPhone or iPad, which ticks a toggled switch and nothing else. */
export function isIos(): boolean {
  const n = nav();
  if (!n) return false;
  // iPadOS reports itself as a Mac, but no Mac has a touch screen.
  return (
    /iPad|iPhone|iPod/.test(n.userAgent) || (n.platform === "MacIntel" && n.maxTouchPoints > 1)
  );
}

/** Whether this device can buzz at all: worth offering the switch for. */
export function hapticsSupported(): boolean {
  const n = nav();
  if (!n) return false;
  // Desktop Chrome has `vibrate` too, with nothing to vibrate.
  return isIos() || (typeof n.vibrate === "function" && n.maxTouchPoints > 0);
}

function readOn(): boolean {
  try {
    return storage()?.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

let on = readOn();
const listeners = new Set<(on: boolean) => void>();

export function hapticsOn(): boolean {
  return on;
}

export function setHapticsOn(next: boolean): void {
  on = next;
  try {
    storage()?.setItem(KEY, next ? "1" : "0");
  } catch {
    // Private mode and the like: it still holds for this visit.
  }
  for (const listener of listeners) listener(next);
}

export function onHapticsChange(listener: (on: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Buzzes `pattern`, `delay` seconds from now. */
function buzz(pattern: Pattern, delay = 0): void {
  const n = nav();
  if (!on || !n || typeof n.vibrate !== "function" || isIos()) return;
  // Chrome refuses, with a console warning, before the page has been pressed.
  if (n.userActivation && !n.userActivation.hasBeenActive) return;
  const go = () => {
    if (on) n.vibrate?.(pattern);
  };
  if (delay > 0) setTimeout(go, delay * 1000);
  else go();
}

export const haptics = {
  /** A checker picked up: the lightest tick. */
  select: () => buzz(PATTERN.select),
  /** A checker set down, `delay` seconds from now. */
  checkerLands: (delay: number) => buzz(PATTERN.land, delay),
  /** A checker borne off: a knock and a lighter echo. */
  bearOff: (delay: number) => buzz(PATTERN.bearOff, delay),
  /** A blot hit: a hard double blow. */
  hit: (delay: number) => buzz(PATTERN.hit, delay),
  /** Something the rules will not allow: two short knocks. */
  denied: () => buzz(PATTERN.denied),
  /** It is now your turn. */
  yourTurn: (delay = 0.12) => buzz(PATTERN.yourTurn, delay),
  /** The game is decided, when the result crest strikes down `impact` seconds from now. */
  result: (victory: boolean, impact: number) =>
    buzz(victory ? PATTERN.victory : PATTERN.defeat, impact),
};

/**
 * On iPhone, a tick for each tap on `element` that `tick()` vouches for. A transparent label
 * covers the element and passes each tap to a hidden switch as the user's own click, which
 * is what Safari ticks for. The switch itself stays out from under the finger, or WebKit
 * would treat the touch as handled and stop the page scrolling. Elsewhere this does nothing.
 *
 * Taps still reach the element's own listeners, by bubbling up from the label. The click
 * that would toggle the switch comes after the press, so a press listener that finds the
 * tap did something calls `tick()`; any other tap's click is cancelled before it gets there.
 */
export function tapTicks(element: HTMLElement): { tick: () => void; stop: () => void } {
  if (!isIos()) return { tick: () => {}, stop: () => {} };
  const label = document.createElement("label");
  label.setAttribute("aria-hidden", "true");
  label.style.cssText = "position:absolute;inset:0;touch-action:manipulation";
  label.style.setProperty("-webkit-tap-highlight-color", "transparent");
  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.setAttribute("switch", "");
  toggle.tabIndex = -1;
  toggle.style.cssText = "position:absolute;width:1px;height:1px;margin:0;visibility:hidden";
  // The label hands its click on to the switch; that second click is not the element's news.
  toggle.addEventListener("click", (event) => event.stopPropagation());
  label.append(toggle);

  /** Whether the tap under way did something, so its click may tick. */
  let due = false;
  // Runs before the press bubbles on to the element, whose listeners then decide.
  label.addEventListener("pointerdown", () => {
    due = false;
  });
  label.addEventListener("click", (event) => {
    // A cancelled click never reaches the switch: no toggle, no tick.
    if (!due || !on) event.preventDefault();
    due = false;
  });
  if (getComputedStyle(element).position === "static") element.style.position = "relative";
  element.append(label);

  return {
    tick() {
      due = true;
    },
    stop() {
      label.remove();
    },
  };
}
