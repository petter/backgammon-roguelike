import { readdirSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { CARD_IDS, RARITIES } from "../src/core/cards.ts";

const names = (folder: string) =>
  readdirSync(new URL(`../src/ui/${folder}/`, import.meta.url)).toSorted();

describe("card art", () => {
  it("has a picture for every card and none left over", () => {
    expect(names("art")).toEqual(CARD_IDS.map((id) => `${id}.webp`).toSorted());
  });

  it("has card stock for every rarity, the back, the finish, the foil and the seal", () => {
    const stock = [
      ...Object.keys(RARITIES),
      "back",
      "varnish",
      "film",
      "sleeve",
      "linen",
      "tooth",
      "cut",
      "foil",
      "holo",
      "gilt",
      "gleam",
      "glare",
      "prism",
    ];
    const files = [...stock.map((name) => `${name}.webp`), "seal.svg"];
    expect(names("stock")).toEqual(files.toSorted());
  });
});
