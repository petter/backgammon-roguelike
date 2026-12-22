import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { placeRow, scaleAt, sidesAt, type TableGeometry } from "../src/ui/tableLayout.ts";

interface Scene {
  at: TableGeometry;
  view: { w: number; h: number };
  toScreen: (x: number, z: number) => { x: number; y: number };
}

/** A board on a table seen by a camera like the game's: from above, leaning back a little. */
function scene(w: number, h: number, half: { w: number; d: number }): Scene {
  const field = { left: 0, right: w, top: 70, bottom: h - 170 };
  const height = field.bottom - field.top;
  const lean = 0.4;
  const camera = new THREE.PerspectiveCamera(26, w / height, 0.1, 200);
  const tan = Math.tan(THREE.MathUtils.degToRad(13));
  const away = Math.max(7.2 / tan, 8.4 / (tan * camera.aspect));
  camera.position.copy(new THREE.Vector3(0, 1, lean).normalize().multiplyScalar(away));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const toScreen = (x: number, z: number) => {
    const at = new THREE.Vector3(x, 0, z).project(camera);
    return { x: ((at.x + 1) / 2) * w, y: field.top + ((1 - at.y) / 2) * height };
  };
  const edge = (z: number) => {
    const { x, y } = toScreen(half.w, z);
    return { left: w - x, right: x, y };
  };
  const [far, near] = [edge(-half.d), edge(half.d)];
  const { left, right } = near;
  return {
    at: {
      board: { left, right, top: far.y, bottom: near.y },
      edges: { far, near },
      play: { left, right, top: far.y + 14, bottom: near.y - 14 },
      field,
      near: "white",
      eye: {
        x: w / 2,
        y: field.top + height / 2,
        distance: height / (2 * tan),
        lean: Math.atan(lean),
      },
    },
    view: { w, h },
    toScreen,
  };
}

const board = { w: 7, d: 5.5 };
const desktop = scene(1280, 800, board);
const phone = scene(390, 844, board);
const snug = scene(560, 690, { w: 8, d: 6.5 });
/** One line of cards. */
const line = (card: number) => card * 1.413;

describe("the table's perspective", () => {
  it("scales things as the board's camera does", () => {
    const { at, toScreen } = desktop;
    const unit = (z: number) => toScreen(1, z).x - toScreen(0, z).x;
    for (const z of [-8, -5.5, 0, 5.5, 8]) {
      expect(scaleAt(at, toScreen(0, z).y)).toBeCloseTo(unit(z) / unit(0), 5);
    }
  });

  it("carries the board's sides on past its ends", () => {
    const { at, toScreen } = desktop;
    for (const z of [-8, 0, 8]) {
      const { x, y } = toScreen(board.w, z);
      expect(sidesAt(at, y).right).toBeCloseTo(x, 5);
    }
  });
});

describe("placeRow", () => {
  it.each([
    ["beside the board on a desktop", desktop, "side"],
    ["at its ends on a phone", phone, "edge"],
    ["over its rails where the window is snug", snug, "rail"],
  ])("lays cards %s, the far side's smaller", (_, { at, view }, place) => {
    const near = placeRow(at, true, view, line);
    const far = placeRow(at, false, view, line);
    expect([near.place, far.place]).toEqual([place, place]);
    expect(far.card).toBeLessThanOrEqual(near.card);
    if (place !== "rail") expect(far.card).toBeLessThan(near.card * 0.95);
  });

  it("keeps every line of a row beside the board clear of it", () => {
    const { at, view } = desktop;
    for (const lines of [1, 2, 4]) {
      const { card, left, width, y } = placeRow(at, false, view, (w) => line(w) * lines);
      const lowest = y + line(card) * lines;
      expect(left + width).toBeLessThan(sidesAt(at, Math.min(lowest, at.board.bottom)).left);
    }
  });
});
