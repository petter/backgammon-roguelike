import "./azizam.css";

/** The names that earn a cutie's welcome, compared without case or surrounding space. */
const CUTIES = new Set(["shivi", "shiva", "shivu"]);

export function isCutie(name: string): boolean {
  return CUTIES.has(name.trim().toLowerCase());
}

const HEARTS = ["❤️", "💖", "💕", "💗", "💘"];
const COUNT = 28;
/** Long enough for the last heart, started late and slow, to leave the screen. */
const LIFETIME = 4600;

let playing = false;

/**
 * An easter egg: hearts float up across the screen around a note for a cutie. It lies over
 * everything, takes no clicks, and clears itself away. Calm motion keeps only the note.
 */
export function celebrate(): void {
  if (playing) return;
  playing = true;
  const layer = document.createElement("div");
  layer.className = "azizam";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const count = calm ? 0 : COUNT;
  for (let index = 0; index < count; index++) {
    const heart = document.createElement("span");
    heart.className = "azizam-heart";
    heart.textContent = HEARTS[index % HEARTS.length] ?? "❤️";
    heart.setAttribute("aria-hidden", "true");
    const style = heart.style;
    style.setProperty("--x", `${Math.random() * 100}vw`);
    style.setProperty("--drift", `${(Math.random() - 0.5) * 30}vw`);
    style.setProperty("--size", `${18 + Math.random() * 30}px`);
    style.setProperty("--delay", `${Math.random() * 1.6}s`);
    style.setProperty("--duration", `${2.4 + Math.random() * 0.6}s`);
    style.setProperty("--spin", `${(Math.random() - 0.5) * 70}deg`);
    layer.append(heart);
  }
  const note = document.createElement("p");
  note.className = "azizam-note";
  note.setAttribute("role", "status");
  note.textContent = "You are a cutie, Azizam ❤️";
  layer.append(note);
  document.body.append(layer);
  window.setTimeout(() => {
    layer.remove();
    playing = false;
  }, LIFETIME);
}
