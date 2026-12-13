/**
 * Smoke-test the five card interactions in the production build. The same seed
 * can be played by hand at /?seed=N. Uses the phone and board projection from perf.
 * pnpm build && PERF_SCALE=1 node scripts/playtest-ui.ts
 */
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";

import type { Page } from "playwright-core";

import { open, serve } from "../perf/browser.ts";
import { press } from "../perf/play.ts";
import { CARDS, type CardId } from "../src/core/cards.ts";
import { applyCommand, type GameState, legalMoves, newGame } from "../src/core/game.ts";

const port = 4328;
const url = `http://127.0.0.1:${port}`;
const server = await serve("dist", port);

async function diceDown(page: Page) {
  await page.waitForSelector("#dice .face:not(.pending)", { timeout: 120_000 });
  await page.waitForFunction(() => !document.querySelector("#dice .face.pending"));
}

async function finishMoves(page: Page, state: GameState) {
  let turn = state;
  for (let move = legalMoves(turn)[0]; move; move = legalMoves(turn)[0]) {
    assert.notEqual(move.from, "bar");
    if (move.from !== "bar") await press(page, move.from);
    await press(page, move.to);
    turn = applyCommand(turn, turn.current, { type: "move", ...move }).state;
  }
  await page.waitForSelector("#end:enabled");
}

async function run(page: Page, seed: number, card: CardId) {
  const { name } = CARDS[card];
  await page.goto(`${url}/?seed=${seed}`);
  await page.click('[data-go="local"]');
  const start = newGame(seed).state;
  const p = start.current;
  const index = start.cards[p].offer.indexOf(card);
  assert.ok(index !== -1, `Seed ${seed} no longer offers ${name}`);
  await page.click(`#offer-cards button:has-text("${name}")`);
  const pick = applyCommand(start, p, { type: "pickCard", index }).state;
  const turn = applyCommand(pick, p, { type: "roll" }).state;
  await diceDown(page);
  if (card === "daredevil") await finishMoves(page, turn);
  const play = async () => {
    // Read the raised card before committing it on a touch screen.
    await page.tap("#hand .card");
    await page.tap("#hand .card-raised");
  };
  await play();
  if (card === "theCut") {
    await finishMoves(page, turn);
    await page.click("#end");
    await page.waitForSelector("#offer.cut .card");
    assert.match(await page.innerText("#offer h2"), /White/);
    await page.tap("#offer-cards .card");
    await page.waitForSelector(".cut-pile");
    assert.match(await page.innerText("#offer h2"), /Black/);
    assert.equal(await page.locator(".cut-pile .card").count(), 3);
    await page.tap('.cut-pile:has-text("Take the pair")');
    await diceDown(page);
    assert.match(await page.innerText("#turn"), /White/);
    assert.equal(await page.locator("#hand .card").count(), 1);
  } else {
    await page.waitForSelector("#aim");
    assert.equal(await page.innerText("#aim-name"), name);
    await page.tap("#aim-cancel");
    await play();
    await page.waitForSelector("#aim");
    // Let the board settle into the space above the targeting controls.
    await sleep(300);
    if (card === "daredevil") {
      await press(page, 6);
      await page.waitForSelector("#aim-confirm");
      await page.tap("#aim-confirm");
      await page.waitForSelector("#offer-cards .card");
      assert.match(await page.innerText("#turn"), /White/);
    } else {
      await press(page, card === "tandem" ? 23 : 0);
      if (card === "tandem") await press(page, 19);
      if (card === "bribe") await press(page, 2);
      await page.waitForSelector("#aim", { state: "hidden" });
      assert.equal(await page.locator("#hand .card").count(), 0);
      assert.equal(await page.locator("#dice .face").count(), card === "tandem" ? 1 : 2);
    }
  }
  console.info(`Passed ${name} · seed ${seed}`);
}

try {
  const session = await open(url, 7);
  try {
    const errors: string[] = [];
    session.page.on("pageerror", (e) => errors.push(e.message));
    for (const [seed, card] of [
      [4, "tandem"],
      [3, "bribe"],
      [3, "runaway"],
      [68, "daredevil"],
      [0, "theCut"],
    ] as const) {
      await run(session.page, seed, card);
    }
    assert.deepEqual(errors, []);
  } finally {
    await session.close();
  }
} finally {
  server.kill();
}
