/**
 * Smoke-test the four new card interactions, the list of cards and a hand under a mouse in the
 * production build. The same seed can be played by hand at /?seed=N. Uses the phone and board
 * projection from perf.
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

/** Raised to be read, a card in hand is nearer than those on the table, and covers any it reaches. */
async function raiseOverTable(page: Page) {
  // Let it settle in the hand.
  await sleep(300);
  await page.tap("#hand .card");
  await page.waitForSelector("#hand .card-raised");
  await sleep(300);
  const laid = page.locator(".table-card");
  const over = await page.locator("#hand .card-raised").boundingBox();
  const under = await laid.boundingBox();
  assert.ok(over && under);
  const spot = { x: over.x + over.width / 2, y: over.y + over.height / 2 };
  // These two are far apart. With a full hand they are not, so one is brought to the other.
  await laid.evaluate(
    (card, [x, y]) => {
      card.style.translate = `${x}px ${y}px`;
    },
    [spot.x - under.x - under.width / 2, spot.y - under.y - under.height / 2] as const,
  );
  const layers = await page.evaluate(
    ({ x, y }) => document.elementsFromPoint(x, y).map((e) => e.closest("#hand, #table")?.id),
    spot,
  );
  assert.ok(layers.includes("table"));
  assert.equal(layers[0], "hand", "A card on the table lies over the raised one");
  await laid.evaluate((card) => card.style.removeProperty("translate"));
  // Put back, as by a tap anywhere else.
  await page.locator("#turn").dispatchEvent("pointerdown");
  await page.waitForSelector("#hand .card-raised", { state: "detached" });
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
  // On a touch screen the first tap raises a card to be read, and the second one plays it: on the
  // card, or where the finger already is, though the card has risen off that spot.
  const play = async (again: "on the card" | "on the spot") => {
    // Let it settle in the hand.
    await sleep(300);
    const box = await page.locator("#hand .card").boundingBox();
    assert.ok(box);
    const spot = [box.x + box.width / 2, box.y + box.height * 0.7] as const;
    await page.touchscreen.tap(...spot);
    await page.waitForSelector("#hand .card-raised");
    await sleep(300);
    if (again === "on the card") await page.tap("#hand .card-raised");
    else await page.touchscreen.tap(...spot);
  };
  await play("on the card");
  if (card === "coldFeet") {
    await page.waitForSelector(".table-trap.table-back");
    assert.equal(await page.locator("#hand .card").count(), 0);
    await finishMoves(page, turn);
    await page.click("#end");
    assert.equal(await page.locator('.table-trap[aria-label="A trap, face down"]').count(), 1);
    await page.tap("#offer-cards .card");
    await diceDown(page);
    await raiseOverTable(page);
    // Seed 3 rolls double threes. Move onto an empty point, cover, then retry.
    for (const left of [3, 2, 1]) {
      await press(page, 0);
      await press(page, 3);
      assert.equal(await page.locator("#dice .face").count(), left);
      if (left === 2) {
        assert.match(await page.innerText(".reveal-trap .reveal-caption"), /Cold Feet.*springs/);
        assert.equal(await page.locator(".table-trap").count(), 0);
      }
    }
  } else if (card === "theCut") {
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
    await play("on the spot");
    await page.waitForSelector("#aim");
    // Let the board settle into the space above the targeting controls.
    await sleep(300);
    await press(page, card === "tandem" ? 23 : 0);
    if (card === "tandem") await press(page, 19);
    if (card === "bribe") await press(page, 2);
    await page.waitForSelector("#aim", { state: "hidden" });
    assert.equal(await page.locator("#hand .card").count(), 0);
    assert.equal(await page.locator("#dice .face").count(), card === "tandem" ? 1 : 2);
  }
  console.info(`Passed ${name} · seed ${seed}`);
}

/** The rules show the kinds' glyphs without a card around them: dark on their discs all the same. */
async function readRules(page: Page) {
  await page.goto(url);
  await page.click('[data-go="rules"]');
  const seals = await page
    .locator(".rules-kind .card-kind-glyph")
    .evaluateAll((all) =>
      all.map((seal) => [getComputedStyle(seal).color, getComputedStyle(seal).backgroundColor]),
    );
  assert.notEqual(seals.length, 0);
  for (const [glyph, disc] of seals) assert.notEqual(glyph, disc);
  console.info("Passed the rules");
}

/** Pointed at by its foot, a card in hand rises off the pointer. It has to stay up all the same. */
async function restOnCard(page: Page) {
  const browser = page.context().browser();
  assert.ok(browser);
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.route(
    (target) => target.hostname !== "127.0.0.1",
    (route) => route.abort(),
  );
  await context.addInitScript(() => localStorage.setItem("guides:off", "1"));
  const desk = await context.newPage();
  await desk.goto(`${url}/?seed=7`);
  await desk.click('[data-go="local"]');
  await desk.click("#offer-cards button");
  const card = desk.locator("#hand .card");
  await card.waitFor();
  // Let it settle in the hand.
  await sleep(600);
  const box = await card.boundingBox();
  assert.ok(box);
  // Its foot may be below the window, where no pointer gets.
  const foot = Math.min(box.y + box.height, 800) - 3;
  // To and fro: a browser may not look again at what is under a pointer that is held still.
  for (let nudge = 0; nudge < 12; nudge++) {
    await desk.mouse.move(box.x + box.width / 2 + (nudge % 2), foot);
    await sleep(40);
    assert.ok(await card.evaluate((c) => c.matches(":hover")), "The card dropped again");
  }
  await context.close();
  console.info("Passed a card pointed at by its foot");
}

try {
  const session = await open(url, 7);
  try {
    const errors: string[] = [];
    session.page.on("pageerror", (e) => errors.push(e.message));
    for (const [seed, card] of [
      [4, "tandem"],
      [3, "bribe"],
      [3, "coldFeet"],
      [0, "theCut"],
    ] as const) {
      await run(session.page, seed, card);
    }
    await readRules(session.page);
    await restOnCard(session.page);
    assert.deepEqual(errors, []);
  } finally {
    await session.close();
  }
} finally {
  server.kill();
}
