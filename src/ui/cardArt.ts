import type { CardId } from "../core/cards.ts";

/** Each card's picture, named after the card. The scripts in `art/` draw them. */
const PICTURES = import.meta.glob<string>("./art/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

/** The paper every card is printed on: one face for each rarity, the back and the varnish. */
const STOCK = import.meta.glob<string>("./stock/*.webp", {
  eager: true,
  import: "default",
  query: "?url",
});

/** Where a card's picture is. */
export function cardArtUrl(card: CardId): string {
  const url = PICTURES[`./art/${card}.webp`];
  if (!url) throw new Error(`No picture for ${card}`);
  return url;
}

/** A card's picture. It is decoration: the card's name and rules say everything it does. */
export function cardArt(card: CardId): HTMLImageElement {
  const picture = document.createElement("img");
  // The hand is rebuilt as the game goes on. Decoding along with the rest keeps it from blinking.
  picture.decoding = "sync";
  picture.src = cardArtUrl(card);
  picture.alt = "";
  picture.draggable = false;
  return picture;
}

/** Held on to, so the browser keeps them at hand instead of asking for them again. */
const ready: HTMLImageElement[] = [];

/** Fetches every picture and all the card stock ahead of time, so no card is dealt blank. */
export function preloadCards(): void {
  for (const url of [...Object.values(STOCK), ...Object.values(PICTURES)]) {
    const picture = new Image();
    // The board and the start screen come first.
    picture.fetchPriority = "low";
    picture.src = url;
    ready.push(picture);
  }
}
