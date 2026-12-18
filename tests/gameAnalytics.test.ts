import { beforeEach, expect, test, vi } from "vitest";

import { identify, track } from "../src/app/analytics.ts";
import { gameReporter, pickDetails } from "../src/app/gameAnalytics.ts";
import type { GameEvent } from "../src/core/game.ts";
import { newGame } from "../src/core/game.ts";
import { type PlayerView, viewFor } from "../src/core/view.ts";
import type { SessionUpdate } from "../src/net/session.ts";
import { game } from "./helpers.ts";

vi.mock("../src/app/analytics.ts", () => ({
  identify: vi.fn<typeof identify>(),
  track: vi.fn<typeof track>(),
}));
const tracked = vi.mocked(track);
const identified = vi.mocked(identify);

const lobby = { code: "abcde", you: "white", players: { white: null, black: null } } as const;
const fresh = viewFor(newGame(1).state, "white");
/** A game under way: a move has been made, so it is no longer the opening position. */
const underWay = viewFor(game({ phase: "roll" }), "white");

const update = (view: PlayerView | null, events: GameEvent[] = []): SessionUpdate => ({
  lobby,
  view,
  events,
});

beforeEach(() => {
  tracked.mockClear();
  identified.mockClear();
});

const seated = {
  ...lobby,
  players: {
    white: { name: "Ada", character: "gambler" },
    black: { name: "Grace", character: "sentinel" },
  },
} as const;

test("online, the visit is named after this seat as its game starts, or is returned to", () => {
  for (const view of [fresh, underWay]) {
    const report = gameReporter("friend");
    report({ lobby: seated, view: null, events: [] });
    report({ lobby: seated, view, events: [] });
    report({ lobby: seated, view, events: [] });
  }
  expect(identified.mock.calls).toEqual([["Ada"], ["Ada"]]);
});

test("on one screen, nobody is named", () => {
  gameReporter("local")({ lobby: seated, view: fresh, events: [] });
  expect(identified).not.toHaveBeenCalled();
});

test("a fresh game is reported as started once; a return to one under way is not", () => {
  const report = gameReporter("matched");
  report(update(null));
  report(update(fresh));
  report(update(fresh));
  expect(tracked.mock.calls).toEqual([["game_started", { mode: "matched" }]]);

  tracked.mockClear();
  gameReporter("online")(update(underWay));
  expect(tracked).not.toHaveBeenCalled();
});

test("online, only this seat's cards are reported, with what was on offer and when", () => {
  // Turn 7 of the match's second game.
  const later = viewFor(game({ phase: "roll", turn: 7, wins: { white: 1, black: 0 } }), "white");
  const at = { mode: "friend", game: 2, turn: 7, side: "white" } as const;
  const report = gameReporter("friend");
  report(update(later));
  report(
    update(later, [
      { type: "cardsOffered", player: "white", cards: ["shield", "charm", "quake"] },
      { type: "cardsOffered", player: "black", cards: null },
      { type: "cardPicked", player: "white", card: "charm" },
      { type: "cardPicked", player: "black", card: null },
      { type: "cardPlayed", player: "white", card: "shield" },
      { type: "cardPlayed", player: "black", card: "quake" },
    ]),
  );
  expect(tracked.mock.calls).toEqual([
    ["card_offered", { ...at, card: "shield", rarity: "uncommon" }],
    ["card_offered", { ...at, card: "charm", rarity: "rare" }],
    ["card_offered", { ...at, card: "quake", rarity: "epic" }],
    [
      "card_picked",
      {
        ...at,
        card: "charm",
        rarity: "rare",
        offered: ["shield", "charm", "quake"],
        offered_rarities: ["uncommon", "rare", "epic"],
        rarest_offered: "epic",
        picked_rarest: false,
      },
    ],
    ["card_played", { mode: "friend", card: "shield" }],
  ]);
});

test("on one screen, both sides' cards are reported, each with its side", () => {
  const report = gameReporter("local");
  report(update(underWay));
  report(
    update(underWay, [
      { type: "cardPicked", player: "white", card: "charm" },
      { type: "cardPicked", player: "black", card: "quake" },
    ]),
  );
  expect(tracked.mock.calls).toEqual([
    ["card_picked", expect.objectContaining({ card: "charm", side: "white" })],
    ["card_picked", expect.objectContaining({ card: "quake", side: "black" })],
  ]);
});

test("a finished game says who won from this seat, and a rematch is reported", () => {
  const over = viewFor(
    game({ phase: "over", winner: "black", winReason: "bearOff", wins: { white: 0, black: 1 } }),
    "white",
  );
  const report = gameReporter("matched");
  report(update(underWay));
  report(update(over, [{ type: "gameWon", winner: "black" }]));
  report(update(fresh, [{ type: "gameStarted", first: "white" }]));
  expect(tracked.mock.calls).toEqual([
    ["game_finished", { mode: "matched", outcome: "lost", reason: "bearOff", game: 1 }],
    ["rematch_started", { mode: "matched" }],
  ]);
});

test("a pick after a reload reports the offer the snapshot showed", () => {
  const picking = viewFor(
    game({
      phase: "pick",
      cards: { ...game().cards, white: { ...game().cards.white, offer: ["shield", "quake"] } },
    }),
    "white",
  );
  const report = gameReporter("matched");
  report(update(picking));
  report(update(underWay, [{ type: "cardPicked", player: "white", card: "quake" }]));
  expect(tracked.mock.calls).toEqual([
    [
      "card_picked",
      pickDetails({ mode: "matched", game: 1, turn: 1, side: "white" }, "quake", [
        "shield",
        "quake",
      ]),
    ],
  ]);
});

test("on one screen, both sides' offers are reported card by card", () => {
  const report = gameReporter("local");
  report(update(underWay));
  report(
    update(underWay, [
      { type: "cardsOffered", player: "white", cards: ["reroll"] },
      { type: "cardsOffered", player: "black", cards: ["loaded"] },
    ]),
  );
  expect(tracked.mock.calls).toEqual([
    [
      "card_offered",
      { mode: "local", game: 1, turn: 1, side: "white", card: "reroll", rarity: "common" },
    ],
    [
      "card_offered",
      { mode: "local", game: 1, turn: 1, side: "black", card: "loaded", rarity: "legendary" },
    ],
  ]);
});

const moment = { mode: "online", game: 1, turn: 3, side: "black" } as const;

test("a pick says whether it took the rarest card on offer, ties included", () => {
  expect(pickDetails(moment, "quake", ["shield", "quake", "reroll"])).toMatchObject({
    rarity: "epic",
    rarest_offered: "epic",
    picked_rarest: true,
  });
  expect(pickDetails(moment, "reroll", ["reroll", "loaded"])).toMatchObject({
    rarest_offered: "legendary",
    picked_rarest: false,
  });
  expect(pickDetails(moment, "reroll", ["reroll", "reroll"]).picked_rarest).toBe(true);
});

test("a pick whose offer went unseen leaves the comparison empty", () => {
  expect(pickDetails(moment, "charm", [])).toEqual({
    ...moment,
    card: "charm",
    rarity: "rare",
    offered: [],
    offered_rarities: [],
    rarest_offered: null,
    picked_rarest: null,
  });
});

test("The Cut reports one pile choice without inflating normal offer counts", () => {
  const report = gameReporter("local");
  report(
    update({ ...underWay, phase: "split" }, [
      { type: "cardsOffered", player: "white", cards: ["coldFeet", "bribe", "charm"] },
    ]),
  );
  report(update(underWay, [{ type: "pileChosen", player: "black", pile: "single" }]));
  expect(tracked.mock.calls).toEqual([["pile_chosen", { mode: "local", pile: "single" }]]);
});
