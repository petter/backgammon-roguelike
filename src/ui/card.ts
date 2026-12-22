import { CARD_IDS, CARDS, type CardId, RARITIES } from "../core/cards.ts";
import { cardArt } from "./cardArt.ts";
import { glyph, KIND_GLYPH } from "./glyphs.ts";

/** Names longer than this many letters are set smaller to fit the name plate. */
const LONG_NAME = 13;

function part(tag: string, className: string, content = ""): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

/**
 * A card as a button, laid out like a printed trading card: a name plate, a picture, a rail
 * with the kind and the rarity, the rules text and a collector line, over a photograph of the
 * rarity's card stock and under a coat of varnish.
 */
export function createCard(
  card: CardId,
  onClick?: () => void,
  /** Shown big enough to study, as when picking. */
  large = false,
): HTMLButtonElement {
  const { name, kind, rarity, text } = CARDS[card];
  const button = document.createElement("button");
  button.type = "button";
  button.className = `card rarity-${rarity}${large ? " card-large" : ""}`;
  // No knife cuts a printed sheet quite true: how far off centre each card came out of it.
  const nth = CARD_IDS.indexOf(card);
  button.style.setProperty("--cut-x", `${(((nth * 5) % 13) - 6) / 100}em`);
  button.style.setProperty("--cut-y", `${(((nth * 7) % 11) - 5) / 100}em`);

  const art = part("span", "card-art");
  art.append(cardArt(card));

  const plate = part("span", "card-name", name);
  // A long name is set a size smaller, so it stays on one line inside the plate.
  if (name.length > LONG_NAME) plate.classList.add("card-name-long");

  const type = part("span", "card-type");
  const kindLabel = part("span", `card-kind kind-${kind.toLowerCase()}`);
  kindLabel.append(
    glyph(KIND_GLYPH[kind], "card-kind-glyph"),
    part("span", "card-kind-word", kind),
  );
  type.append(kindLabel, part("span", "card-rarity", RARITIES[rarity].name));

  const foot = part("span", "card-foot");
  const number = `${nth + 1}/${CARD_IDS.length}`;
  foot.append(part("span", "", "Core set"), part("span", "", number));

  const frame = part("span", "card-frame");
  // The last two words keep together: no line holds one word alone.
  const rules = part("span", "card-text", text.replace(/ (?=\S+$)/, "\u00a0"));
  frame.append(plate, art, type, rules, foot);
  button.append(frame, part("span", "card-gloss"));
  if (onClick) button.addEventListener("click", onClick);
  return button;
}

/** No hand fans cards quite evenly: how far each strays from its place, the same every time. */
const STRAY = [0.4, -0.6, 0.3, -0.4, 0.5];

/**
 * Arranges a card as one of `count` held in a fan: all turn about the same point below the
 * hand, so the outer cards lean away from the middle and sit lower, and their feet lie closer
 * together than their names. The styles of both hands read the two properties set here.
 */
export function fanCard(card: HTMLElement, index: number, count: number): void {
  const offset = index - (count - 1) / 2;
  const stray = STRAY[index % STRAY.length] ?? 0;
  card.style.setProperty("--tilt", `${offset * 5 + stray}deg`);
  card.style.setProperty("--drop", `${offset * offset * 3 - stray * 2}px`);
}
