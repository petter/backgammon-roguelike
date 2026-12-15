import { hapticsOn, hapticsSupported, onHapticsChange, setHapticsOn } from "../audio/haptics.ts";

/** A phone with lines either side: buzzing, or crossed out when turned off. */
const PHONE = '<rect x="8" y="4.5" width="8" height="15" rx="1.8"/>';
const BUZZ = '<path d="M4.5 9v6M19.5 9v6M2 10.5v3M22 10.5v3"/>';
const CROSS = '<path d="M4 4l16 16"/>';

function icon(on: boolean): string {
  return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${PHONE}${on ? BUZZ : CROSS}</svg>`;
}

/**
 * The vibration on/off button, beside the sound one. Shown only where the device can buzz;
 * the choice is remembered for the next visit.
 */
export function createHapticsToggle(button: HTMLButtonElement): void {
  if (!hapticsSupported()) return;
  button.hidden = false;
  const show = (on: boolean) => {
    button.innerHTML = icon(on);
    // A steady name: being pressed is what says the vibration is off.
    button.setAttribute("aria-pressed", String(!on));
    button.setAttribute("aria-label", "Turn off vibration");
    button.title = on ? "Vibration on" : "Vibration off";
  };
  show(hapticsOn());
  onHapticsChange(show);
  button.addEventListener("click", () => setHapticsOn(!hapticsOn()));
}
