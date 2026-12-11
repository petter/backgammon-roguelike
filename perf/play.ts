import { setTimeout as sleep } from "node:timers/promises";

import type { Page } from "playwright-core";

import { rollsByItself } from "../src/app/autoRoll.ts";
import { applyCommand, legalMoves, newGame } from "../src/core/game.ts";
import { viewFor } from "../src/core/view.ts";
import { FIELD_HALF_D, pointSide, pointX, TRAY_X } from "../src/render/layout.ts";
import type { Metrics, Session } from "./browser.ts";

/** The game every run plays: the same deal, the same dice. */
export const SEED = 7;

/** What is measured, in the order it is played. */
export const SCENARIOS = {
  menu: "Start screen, nobody touching it",
  pick: "Choosing a card: the offer is up over a still board",
  roll: "Taking a card and the throw of the dice that follows",
  turn: "Your move: dice down, movable checkers glowing",
  move: "Picking up a checker and moving it",
  rest: "Board at rest: out of moves, or waiting for the opponent",
} as const;
export type Scenario = keyof typeof SCENARIOS;

/** Seconds an idle state is watched for. */
const IDLE_MS = 8000;
/** Time for whatever just happened on screen to finish before a state counts as idle. */
const SETTLE_MS = 2000;
/**
 * The longest a state is waited on to come to rest. Drawn in software, as in CI, a frame
 * can take most of a second and an animation many times its length.
 */
const SETTLE_LIMIT_MS = 30_000;
/** How long nothing may happen for a state to count as come to rest. */
const QUIET_MS = 1000;
/** How long the dice are given to land. */
const THROW_LIMIT_MS = 120_000;

/**
 * Where a spot on the playfield is on the page, worked out from the camera the game last
 * drew with. The game is not asked: any build can be played this way.
 */
async function toScreen(page: Page, x: number, z: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([wx, wz]) => {
      const { projection, view } = window.perfProbe.camera;
      const canvas = document.querySelector("#stage canvas");
      if (!projection || !view || !canvas) throw new Error("The board has not been drawn yet");
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page
      const apply = (m: number[], v: number[]) =>
        [0, 1, 2, 3].map(
          (row) =>
            (m[row] ?? 0) * (v[0] ?? 0) +
            (m[row + 4] ?? 0) * (v[1] ?? 0) +
            (m[row + 8] ?? 0) * (v[2] ?? 0) +
            (m[row + 12] ?? 0) * (v[3] ?? 0),
        );
      const clip = apply(projection, apply(view, [wx ?? 0, 0, wz ?? 0, 1]));
      const w = clip[3] ?? 1;
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + (((clip[0] ?? 0) / w + 1) / 2) * rect.width,
        y: rect.top + ((1 - (clip[1] ?? 0) / w) / 2) * rect.height,
      };
    },
    [x, z],
  );
}

/** How many times the shadow map has been drawn since the page loaded. */
function shadowPasses(page: Page): Promise<number> {
  return page.evaluate(() => window.perfProbe.shadowPassesEver);
}

/** Where to press for a point, the bar's entry or the tray: well inside each. */
function spotFor(where: number | "off"): { x: number; z: number } {
  if (where === "off") return { x: TRAY_X, z: 0 };
  return { x: pointX(where), z: pointSide(where) * (FIELD_HALF_D - 1.2) };
}

async function press(page: Page, where: number | "off"): Promise<void> {
  const spot = spotFor(where);
  const at = await toScreen(page, spot.x, spot.z);
  await page.mouse.click(at.x, at.y);
}

/**
 * Plays the measured stretch of a local game and returns what each part of it cost. The
 * same game runs here in step with the page, from the same seed, so this knows which
 * moves are legal without reading anything off the screen.
 */
export async function play(
  session: Session,
  url: string,
  shots?: string,
): Promise<Record<Scenario, Metrics>> {
  const { page, measure } = session;
  /** A picture of the page as a scenario ends, to see that it still looks as it should. */
  const shoot = async (name: Scenario) => {
    if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
  };
  let { state } = newGame(SEED);
  const view = () => viewFor(state, state.current);
  const apply = (command: Parameters<typeof applyCommand>[2]) => {
    ({ state } = applyCommand(state, state.current, command));
  };
  const diceDown = async () => {
    await page.waitForSelector("#dice .face:not(.pending)", { timeout: THROW_LIMIT_MS });
    await page.waitForFunction(() => !document.querySelector("#dice .face.pending"));
  };
  /**
   * Waits for what just happened on screen to finish: at least the usual time, then until
   * nothing solid has moved for a while, which is when the shadows stop being drawn. A
   * build that draws them every frame regardless is waited on to the limit.
   */
  const settle = async () => {
    await sleep(SETTLE_MS);
    const until = performance.now() + SETTLE_LIMIT_MS;
    let seen = await shadowPasses(page);
    let quietSince = performance.now();
    while (performance.now() < until && performance.now() - quietSince < QUIET_MS) {
      await sleep(250);
      const now = await shadowPasses(page);
      if (now !== seen) quietSince = performance.now();
      seen = now;
    }
  };
  const moveOnce = async () => {
    const move = legalMoves(view()).find((candidate) => candidate.to !== "off");
    if (!move) throw new Error(`Seed ${SEED} leaves no move to make; pick another`);
    if (move.from !== "bar") await press(page, move.from);
    await sleep(350);
    await press(page, move.to);
    apply({ type: "move", from: move.from, to: move.to, die: move.die });
  };

  await page.goto(`${url}/?seed=${SEED}`);
  await page.waitForSelector('[data-go="local"]');
  await settle();
  const menu = await measure(IDLE_MS);
  await shoot("menu");

  await page.click('[data-go="local"]');
  if (state.phase !== "pick") throw new Error(`Seed ${SEED} does not open on a card pick`);
  await page.waitForSelector("#offer-cards button");
  await settle();
  const pick = await measure(IDLE_MS);
  await shoot("pick");

  const roll = await measure(7000, async () => {
    await page.click("#offer-cards button");
    apply({ type: "pickCard", index: 0 });
    // The dice are thrown for the player when the card just taken cannot be played first.
    if (!rollsByItself(view())) throw new Error(`Seed ${SEED} holds the roll back; pick another`);
    apply({ type: "roll" });
    await diceDown();
  });
  await shoot("roll");
  await settle();
  // The camera stays put from here on in a game on one screen.
  await page.evaluate(() => {
    window.perfProbe.watchCamera = false;
  });
  const turn = await measure(IDLE_MS);
  await shoot("turn");

  const move = await measure(2500, moveOnce);
  await shoot("move");

  while (legalMoves(view()).length > 0) {
    await moveOnce();
    await sleep(700);
  }
  await settle();
  const rest = await measure(IDLE_MS);
  await shoot("rest");

  return { menu, pick, roll, turn, move, rest };
}
