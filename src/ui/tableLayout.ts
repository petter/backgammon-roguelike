/** Where cards lie on the table round the board: pure geometry, in client pixels. */

import type { Player } from "../core/board.ts";

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** One edge of the board, from corner to corner, and its height in the window. */
export interface Edge {
  left: number;
  right: number;
  y: number;
}

/** Where the board is drawn, in client pixels, and whose edge of it is nearest the viewer. */
export interface TableGeometry {
  board: Rect;
  /** The board's far and near edge. Its sides run between them, closing in with distance. */
  edges: { far: Edge; near: Edge };
  /** The felt the checkers stand on, inside the rails: cards never lie over it. */
  play: Rect;
  /** The part of the window the board is drawn in, clear of the HUD. */
  field: Rect;
  near: Player;
  /**
   * Where the board is seen from: straight above this spot in the window, this many pixels
   * away, with the table leaning back by this many radians. Cards drawn from there lie on it.
   */
  eye: { x: number; y: number; distance: number; lean: number };
}

/** A row of cards: how wide each is, and the spot it grows from, line by line. */
export interface Row {
  place: "edge" | "side" | "rail";
  card: number;
  left: number;
  width: number;
  y: number;
  grows: "up" | "down";
}

/** Room between the cards and the board's edge. */
const GAP = 8;

/** A card's height, for a width of one. */
const TALL = 1.413;

/** The smallest a card shrinks to where room is short, as on a short phone. */
const MIN_H = 20;

/**
 * How large a thing on the table is drawn at this height in the window, next to one in the
 * middle of the view: what lies further up lies further away.
 */
export function scaleAt({ eye }: TableGeometry, y: number): number {
  return 1 - ((eye.y - y) / eye.distance) * Math.tan(eye.lean);
}

/** Where the lines of the board's two sides are at this height, on the board or past its ends. */
export function sidesAt({ edges: { far, near } }: TableGeometry, y: number) {
  const t = (y - far.y) / (near.y - far.y);
  return {
    left: far.left + (near.left - far.left) * t,
    right: far.right + (near.right - far.right) * t,
  };
}

/**
 * Where one side's cards lie: above or below the board where the window leaves room
 * there, as on a phone held upright; else in the space to the board's left; else at the
 * board's edge, over its rail but never its felt, shrunk to fit. They lie on the same table
 * as the board, so the far side's are drawn smaller and further in, as the board's far end is.
 *
 * `tall` measures a row of cards this wide, wrapped to this width.
 */
export function placeRow(
  at: TableGeometry,
  near: boolean,
  view: { w: number; h: number },
  tall: (card: number, width: number) => number,
): Row {
  const { board, play, field } = at;
  // Smaller on a phone, whose board is small too.
  const w = view.w <= 640 || view.h <= 500 ? 40 : 52;
  const h = w * TALL;
  /** Along the board's edge, from corner to corner. */
  const span = (y: number) => {
    const sides = sidesAt(at, y);
    const left = Math.max(GAP, sides.left);
    return { left, width: Math.max(w, Math.min(sides.right, view.w - GAP) - left) };
  };

  const room = Math.min(board.top - field.top, field.bottom - board.bottom);
  const below = board.bottom + GAP + h / 2;
  // The near side's cards are the larger.
  if (room >= h * scaleAt(at, below) + GAP * 2) {
    const y = near ? below : board.top - GAP - h / 2;
    const card = w * scaleAt(at, y);
    return near
      ? { place: "edge", card, ...span(y), y: board.bottom + GAP, grows: "down" }
      : { place: "edge", card, ...span(y), y: board.top - GAP, grows: "up" };
  }

  if (board.left - field.left >= w + GAP * 3) {
    const left = field.left + GAP;
    const width = (y: number) => sidesAt(at, y).left - GAP * 2 - left;
    if (near) {
      const card = w * scaleAt(at, board.bottom - h / 2);
      return {
        place: "side",
        card,
        left,
        width: width(board.bottom),
        y: board.bottom,
        grows: "up",
      };
    }
    const card = w * scaleAt(at, board.top + h / 2);
    // The board widens toward the viewer, so the row's lowest line comes closest to it.
    const lowest = board.top + tall(card, width(board.bottom));
    return { place: "side", card, left, width: width(lowest), y: board.top, grows: "down" };
  }

  // Out to the felt's edge, the rail included, less a little gap on either side.
  const most = Math.min(play.top - field.top, field.bottom - play.bottom) - 8;
  const y = near ? play.bottom : play.top;
  const card = Math.min(w * scaleAt(at, y), Math.max(MIN_H, most) / TALL);
  return near
    ? { place: "rail", card, ...span(y), y: y + 4, grows: "down" }
    : { place: "rail", card, ...span(y), y: y - 4, grows: "up" };
}
