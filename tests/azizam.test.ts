import { describe, expect, it } from "vitest";

import { isCutie } from "../src/ui/lobby/azizam.ts";

describe("isCutie", () => {
  it("knows every spelling, in any case and with stray space", () => {
    for (const name of ["Shivi", "shiva", "SHIVU", "  Shivi "]) expect(isCutie(name)).toBe(true);
  });

  it("leaves other names alone, even ones that start the same", () => {
    for (const name of ["", "Shiv", "Shivani", "Petter"]) expect(isCutie(name)).toBe(false);
  });
});
