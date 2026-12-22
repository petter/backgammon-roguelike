import "./table.css";
import type { Player } from "../core/board.ts";
import { createCard } from "./card.ts";
import { el } from "./dom.ts";
import type { Mark } from "./marks.ts";
import { placeRow, type TableGeometry } from "./tableLayout.ts";

export interface TableSide {
  player: Player;
  /** How the close-up names whose side it is: "you" or "Ada". */
  owner: string;
  marks: Mark[];
}

export interface TableView {
  render: (sides: TableSide[]) => void;
  /** Puts each side's cards in place again, as after the board has moved or resized. */
  layout: () => void;
  /** Puts away a card shown up close, as when a pass-and-play turn hands the device over. */
  dismiss: () => void;
  clear: () => void;
}

/** How wide a card's face is drawn, in pixels, before it is shrunk whole to lie on the table. */
const FACE_W = 150;

/** Lays one side's cards where they belong on the table. */
function layRow(row: HTMLElement, at: TableGeometry, near: boolean): void {
  const { style } = row;
  const size = (card: number, width: number) => {
    style.setProperty("--table-w", `${card}px`);
    style.setProperty("--table-k", `${card / FACE_W}`);
    style.width = `${width}px`;
  };
  const { innerWidth: w, innerHeight: h } = window;
  const spot = placeRow(at, near, { w, h }, (card, width) => {
    size(card, width);
    return row.offsetHeight;
  });
  row.dataset.place = spot.place;
  size(spot.card, spot.width);
  style.left = `${spot.left}px`;
  style.top = spot.grows === "down" ? `${spot.y}px` : "";
  style.bottom = spot.grows === "up" ? `${h - spot.y}px` : "";
}

/** A card on the table: face up, or the back of one. Pressed, it is shown up close. */
function tableCard(mark: Mark, onOpen: () => void): HTMLButtonElement {
  let button: HTMLButtonElement;
  if (mark.faceDown || !mark.card) {
    button = document.createElement("button");
    button.type = "button";
    const back = document.createElement("span");
    back.className = "card-back";
    button.append(back);
    button.classList.add("table-back");
  } else {
    button = createCard(mark.card);
  }
  button.classList.add("table-card", `table-${mark.kind}`);
  button.setAttribute("aria-label", `${mark.label}${mark.faceDown ? ", face down" : ""}`);
  button.title = mark.label;
  button.addEventListener("click", onOpen);
  return button;
}

/**
 * The cards lying on the table in front of each player, at their own edge of the board, so
 * both players can see what is in play. Any of them can be pressed to see it up close.
 */
export function createTable(locate: () => TableGeometry | null): TableView {
  const root = el("table");
  const rows = new Map<Player, HTMLElement>();
  let shown: TableSide[] = [];
  const zoom = createZoom();

  const rowFor = (player: Player) => {
    let row = rows.get(player);
    if (!row) {
      row = document.createElement("div");
      row.className = "table-side";
      rows.set(player, row);
      root.append(row);
    }
    return row;
  };

  const layout = () => {
    const at = locate();
    if (!at) return;
    const { eye } = at;
    root.style.perspective = `${eye.distance}px`;
    root.style.perspectiveOrigin = `${eye.x}px ${eye.y}px`;
    root.style.setProperty("--lean", `${eye.lean}rad`);
    for (const [player, row] of rows) {
      if (row.childElementCount === 0) continue;
      const near = player === at.near;
      row.dataset.near = String(near);
      layRow(row, at, near);
    }
  };

  window.addEventListener("resize", layout);
  // The canvas, not the box round it: the box changes size first, and until the canvas has
  // followed, the board is not where it will be drawn.
  const canvas = document.querySelector("#stage canvas");
  if (canvas && typeof ResizeObserver !== "undefined") {
    new ResizeObserver(layout).observe(canvas);
  }

  return {
    render(sides) {
      // Only redrawn when something changed, so a card being pointed at is not replaced.
      if (JSON.stringify(sides) === JSON.stringify(shown)) {
        layout();
        return;
      }
      shown = sides;
      for (const side of sides) {
        const row = rowFor(side.player);
        row.setAttribute(
          "aria-label",
          side.owner === "you" ? "On the table in front of you" : `In front of ${side.owner}`,
        );
        // Only a card that has just been laid down lands; the others lie still.
        const before = new Set([...row.children].map((card) => (card as HTMLElement).dataset.key));
        const seen = new Map<string, number>();
        row.replaceChildren(
          ...side.marks.map((mark) => {
            const id = `${mark.kind}:${mark.card ?? "hidden"}`;
            const nth = (seen.get(id) ?? 0) + 1;
            seen.set(id, nth);
            const key = `${id}:${nth}`;
            // Focus goes back to this card after the close-up, even if the row was redrawn.
            const find = () => row.querySelector<HTMLElement>(`[data-key="${key}"]`);
            const card = tableCard(mark, () => zoom.open(mark, side.owner, find));
            card.dataset.key = key;
            if (!before.has(key)) card.classList.add("table-new");
            return card;
          }),
        );
      }
      layout();
    },
    layout,
    dismiss: () => zoom.close(),
    clear() {
      shown = [];
      zoom.close();
      for (const row of rows.values()) row.replaceChildren();
    },
  };
}

/** A table card shown up close, with what it does. Any press or Escape puts it back. */
function createZoom(): {
  open: (mark: Mark, owner: string, returnTo: () => HTMLElement | null) => void;
  close: () => void;
} {
  const root = document.createElement("div");
  root.id = "table-zoom";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "table-zoom-title");
  root.hidden = true;
  const holder = document.createElement("div");
  holder.className = "table-zoom-card card-large";
  const caption = document.createElement("div");
  caption.className = "table-zoom-caption";
  const kicker = document.createElement("p");
  kicker.className = "table-zoom-kicker";
  const title = document.createElement("h2");
  title.id = "table-zoom-title";
  const detail = document.createElement("p");
  const close = document.createElement("button");
  close.type = "button";
  close.className = "table-zoom-close";
  close.textContent = "Close";
  caption.append(kicker, title, detail, close);
  root.append(holder, caption);
  document.body.append(root);

  let returnTo: (() => HTMLElement | null) | null = null;
  const hide = () => {
    if (root.hidden) return;
    root.hidden = true;
    // Nothing of the card is left behind, even hidden: it may be a secret trap.
    holder.replaceChildren();
    kicker.textContent = "";
    title.textContent = "";
    detail.textContent = "";
    returnTo?.()?.focus();
    returnTo = null;
  };
  root.addEventListener("click", hide);
  root.addEventListener("keydown", (event) => {
    // While it is open, keys belong to it: E must not end the turn behind it.
    event.stopPropagation();
    if (event.key === "Escape") hide();
    // Close is the one thing to reach; Tab stays on it.
    if (event.key === "Tab") {
      event.preventDefault();
      close.focus();
    }
  });

  return {
    open(mark, owner, from) {
      returnTo = from;
      root.className = `table-zoom-${mark.kind}`;
      let card: HTMLElement;
      if (mark.card) {
        card = createCard(mark.card, undefined, true);
        card.tabIndex = -1;
      } else {
        card = document.createElement("span");
        card.className = "card-back table-zoom-back";
      }
      holder.replaceChildren(card);
      const where = owner === "you" ? "In front of you" : `In front of ${owner}`;
      const kind = { hex: "Hex", ward: "Ward", trap: "Trap, face down", boon: "In play" }[
        mark.kind
      ];
      kicker.textContent = `${where} · ${kind}`;
      title.textContent = mark.label;
      detail.textContent = mark.title;
      root.hidden = false;
      close.focus({ focusVisible: false });
    },
    close: hide,
  };
}
