/**
 * Play complete games through the same command path as hot-seat play.
 * node scripts/playtest.ts [games] [all|cardId,...|-] [firstSeed]
 * With no focus, both seats draft at random. With one, one seat always takes
 * that card and the other passes it. The policy sees only its own PlayerView.
 */
import {
  applyMove,
  allHome,
  type Move,
  opponent,
  type Player,
  pointAt,
} from "../src/core/board.ts";
import { CARD_IDS, type CardId, isCardId } from "../src/core/cards.ts";
import { applyCommand, cardBlock, type Command, legalMoves, newGame } from "../src/core/game.ts";
import { must } from "../src/core/must.ts";
import { createRng, type Rng } from "../src/core/rng.ts";
import { cardTargets, type Target, type TargetCard } from "../src/core/targets.ts";
import { type PlayerView, viewFor } from "../src/core/view.ts";

const distance = (player: Player, point: number) => (player === "white" ? point + 1 : 24 - point);
const pct = (n: number, total: number) => ((100 * n) / total).toFixed(1);

function draft(view: PlayerView, rng: Rng, focus: CardId | null, taker: Player): Command {
  const indices = view.offer.map((_, i) => i);
  const take = view.you === taker;
  const choices = indices.filter((i) => (take ? view.offer[i] === focus : view.offer[i] !== focus));
  const options = focus && choices.length ? choices : indices;
  return { type: "pickCard", index: must(options[rng.int(options.length)], "offer") };
}

/** The splitter tries to make a tempting singleton. Each seat values the piles independently. */
function cut(view: PlayerView): Command {
  const { board, you, offer } = view;
  const enemy = opponent(you);
  const weights: Partial<Record<CardId, number>> = {
    loaded: 9,
    charm: 6,
    shield: 5,
    bribe: 4,
    counterpunch: 5,
    theCut: 2.5,
    tandem: 4,
    leadWeight: 4,
    runaway: 2,
    daredevil: 5,
    flipBones: 6,
    backstep: 4,
  };
  const values = offer.map((id) => {
    let value = weights[id] ?? 3;
    if (id === "quake")
      value = board.points.some((p, i) => p.owner === enemy && distance(you, i) <= 6) ? 6 : 0;
    if (id === "horseshoe" && board.bar[you]) value = 10;
    if (id === "daredevil" && board.off[you]) value = 1;
    if (id === "tandem" && !board.points.some((p) => p.owner === you && p.count === 2)) value = 1;
    if ((id === "counterpunch" || id === "shield") && board.off[you] && board.off[enemy]) value = 0;
    return view.hand.includes(id) || view.traps.some((t) => t === id) ? value * 0.3 : value;
  });
  if (view.phase === "split")
    return { type: "splitOffer", index: values.indexOf(Math.max(...values)) };
  const single = must(view.cut?.single ?? undefined, "split");
  const pair = values.reduce((sum, v, i) => (i === single ? sum : sum + v), 0);
  return {
    type: "choosePile",
    pile: must(values[single], "single") > 0.85 * pair ? "single" : "pair",
  };
}

/** Prefer breaking an anchor, but avoid forcing the enemy into an easy hit. */
function runnerScore(view: PlayerView, point: number): number {
  const enemy = opponent(view.you);
  const away = distance(enemy, point);
  const step = enemy === "white" ? -1 : 1;
  // Alternate policy: wait until our board is settled. Prefer an exposed pair
  // near their home, where bringing a checker all the way back costs the most.
  if (process.env.PLAYTEST_RUNNER === "expose") {
    const count = pointAt(view.board, point).count;
    let pressure = count === 2 ? 9 : 0;
    if (count === 1) pressure -= 3;
    for (let d = 1; d <= 6; d++) {
      const ahead = view.board.points[point + step * d];
      if (ahead?.owner === view.you && ahead.count === 1) pressure -= 5;
      if (ahead?.owner === view.you && ahead.count >= 2 && count === 2) pressure += 3;
      if (ahead?.owner === null) pressure += 1;
    }
    return pressure - away * 0.5;
  }
  let value = (pointAt(view.board, point).count === 2 ? 10 : 0) + (away > 6 ? 6 : 0) - away / 10;
  for (let die = 1; die <= 6; die++) {
    const p = view.board.points[point + step * die];
    if (p?.owner === view.you && p.count === 1) value -= 2.5;
    if (p?.count === 0) value++;
  }
  return value;
}

/** Split an enemy pair for a follow-up hit, or spoil their Daredevil bet. */
function bribe(view: PlayerView, hit: boolean): Target | null {
  const { you, board } = view;
  const enemy = opponent(you);
  let best: Target | null = null;
  let bestValue = 0;
  for (const { point, to } of cardTargets(view, "bribe")) {
    if (to === undefined) continue;
    const die = Math.abs(point - to);
    const pair = pointAt(board, point).count === 2;
    const split = pair && !pointAt(board, to).count;
    const after = applyMove(board, { player: enemy, from: point, to, die }).board;
    const open = pair && legalMoves({ ...view, board: after }).some((m) => m.to === point);
    const marked = point === view.dare[enemy];
    if (!open && !marked && (hit || view.hand.length < 3)) continue;
    const opening = split ? 6 : 0;
    const value = (open ? 23 + distance(you, point) / 2 : opening) + (marked ? 28 : 0) - die * 2;
    if (value > bestValue) {
      bestValue = value;
      best = { point, to };
    }
  }
  return best;
}

/** Vary the value of hitting vs building points. In a race, bring the back men home. */
function score(view: PlayerView, move: Move, attack: boolean): number {
  const { board, you } = view;
  const { from, to, die } = move;
  if (to === "off") return 40 + (from !== "bar" && distance(you, from) === die ? 1 : 0);
  const away = distance(you, to);
  const start = from === "bar" ? 25 : distance(you, from);
  const target = pointAt(board, to);
  const before = from === "bar" ? 0 : pointAt(board, from).count;
  const enemy = opponent(you);
  const hit = target.owner === enemy;
  const exposed = !view.shielded[you] && (hit || !target.count);
  const risk =
    exposed &&
    ((away <= 6 && board.bar[enemy] > 0) ||
      board.points.some((p, i) => {
        const reach = away - distance(you, i);
        return p.owner === enemy && reach > 0 && reach <= 6;
      }));
  let value = start - away + start / 10;
  if (start > 6 && away <= 6) value += 2;
  if (hit) value += (attack ? 14 : 9) + away / 2;
  if (before === 1) value += 2;
  if (before === 2) value -= 3;
  if (target.owner === you && target.count === 1) value += attack ? 3 : 6;
  if (risk) value -= (attack ? 2 : 4) + away / 4;
  return value;
}

function action(view: PlayerView, rng: Rng, attack: boolean): Command {
  const { board, you, dice, hand } = view;
  const playable = (id: CardId) => hand.includes(id) && !cardBlock(view, id, view.traps);
  const use = (id: CardId): Command => ({ type: "playCard", index: hand.indexOf(id) });
  const aim = (id: TargetCard, target: Target): Command => ({
    type: "playCard",
    index: hand.indexOf(id),
    ...target,
  });
  if (view.phase === "split" || view.phase === "choose") return cut(view);
  if (view.phase === "roll") return { type: "roll" };

  const enemy = opponent(you);
  const low = Math.min(...dice);
  const high = Math.max(...dice);
  const urgent = hand.length >= 4 || board.off[enemy] >= 10 || board.off[you] >= 10;
  if (playable("horseshoe") && (board.bar[you] || urgent || view.counts[enemy].traps))
    return use("horseshoe");
  for (const id of [
    "mirror",
    "looseBoard",
    "counterpunch",
    "theCut",
    "leadWeight",
    "backstep",
    "quake",
  ] as const) {
    if (playable(id)) return use(id);
  }
  const moves = legalMoves(view);
  const stuck = !moves.length && dice.length > 0;
  const hit = moves.some((m) => m.to !== "off" && pointAt(board, m.to).owner === enemy);
  if (hand.includes("bribe")) {
    const target = bribe(view, hit);
    if (target) return aim("bribe", target);
  }
  if (!hit && hand.includes("tandem")) {
    const target = cardTargets(view, "tandem").find(
      (t) => t.to !== undefined && (Math.abs(t.point - t.to) >= 2 || high === 1),
    );
    if (target) return aim("tandem", target);
  }
  if (hand.includes("runaway") && (process.env.PLAYTEST_RUNNER !== "expose" || !moves.length)) {
    const [target] = cardTargets(view, "runaway").toSorted(
      (a, b) => runnerScore(view, b.point) - runnerScore(view, a.point),
    );
    if (target) return aim("runaway", target);
  }
  const blot = board.points.some((p) => p.owner === you && p.count === 1);
  if (playable("shield") && (urgent || blot || hit)) return use("shield");
  if (playable("loaded") && (low <= 3 || urgent || stuck)) return use("loaded");
  if (playable("coinToss") && (stuck || high - low >= 3 || (urgent && low < 3)))
    return use("coinToss");
  if (playable("flipBones") && (stuck || (low <= 2 && high <= 3))) return use("flipBones");
  if (playable("reroll") && (stuck || (!hit && high <= 2))) return use("reroll");
  if (playable("chisel") && (stuck || urgent || allHome(board, you) || (!hit && high >= 5)))
    return use("chisel");
  if (playable("charm") && (dice.length <= 1 || stuck)) return use("charm");
  if (playable("quietStep") && !hit) return use("quietStep");
  if (!moves.length && hand.includes("daredevil")) {
    const [target] = cardTargets(view, "daredevil").toSorted(
      (a, b) => distance(you, b.point) - distance(you, a.point),
    );
    if (target) return aim("daredevil", target);
  }

  if (!moves.length) return { type: "endTurn" };
  const scores = moves.map((m) => score(view, m, attack) + rng.next() / 2);
  const { from, to, die } = must(moves[scores.indexOf(Math.max(...scores))], "move");
  return { type: "move", from, to, die };
}

function series(count: number, firstSeed: number, focus: CardId | null) {
  const cards = new Map(CARD_IDS.map((id) => [id, { picked: 0, played: 0, triggered: 0 }]));
  const stats = (id: CardId) => must(cards.get(id), id);
  let wins = 0;
  let openings = 0;
  let skips = 0;
  let hits = 0;
  let passes = 0;
  let duplicates = 0;
  let turns = 0;
  let singles = 0;
  let pairs = 0;
  let paid = 0;
  let restricted = 0;
  for (let seed = firstSeed; seed < firstSeed + count; seed++) {
    let { state } = newGame(seed);
    const first = state.current;
    const taker = seed % 2 === 0 ? "white" : "black";
    const rng = createRng(seed + 100_000);
    let moved = false;
    for (let step = 0; !state.winner; step++) {
      if (step >= 3000) throw new Error(`Stalled on seed ${seed}`);
      const p = state.current;
      const view = viewFor(state, p);
      const cmd =
        view.phase === "pick" ? draft(view, rng, focus, taker) : action(view, rng, seed % 4 < 2);
      if (cmd.type === "pickCard" && new Set(view.offer).size < view.offer.length) duplicates++;
      if (
        cmd.type === "move" &&
        view.running !== null &&
        legalMoves({ ...view, running: null }).length > legalMoves(view).length
      )
        restricted++;
      if (cmd.type === "choosePile") {
        if (cmd.pile === "single") singles++;
        else pairs++;
        for (const card of view.offer) stats(card).picked++;
      }
      const result = applyCommand(state, p, cmd);
      if (process.env.PLAYTEST_TRACE)
        console.info(JSON.stringify({ seed, p, dice: view.dice, cmd, events: result.events }));
      for (const event of result.events) {
        if (event.type === "cardPicked" && event.card) stats(event.card).picked++;
        if ((event.type === "cardPlayed" || event.type === "trapSet") && event.card)
          stats(event.card).played++;
        if (event.type === "trapSprung" || event.type === "hexStruck")
          stats(event.card).triggered++;
        if (event.type === "hexWarded") stats(event.ward).triggered++;
        if (event.type === "handFull") skips++;
        if (event.type === "hit") hits++;
        if (event.type === "dareWon") paid++;
        if (event.type === "pieceMoved" && event.player === p) moved = true;
      }
      state = result.state;
      if (result.events.some((e) => e.type === "turnEnded") || state.winner) {
        turns++;
        if (!moved) passes++;
        moved = false;
      }
    }
    if (state.winner === taker) wins++;
    if (state.winner === first) openings++;
  }
  const result = focus ? `${focus} taker=${pct(wins, count)}%` : "neutral";
  console.info(
    result,
    `games=${count} opener=${pct(openings, count)}% turns=${(turns / count).toFixed(1)}`,
    `hits=${(hits / count).toFixed(1)} no move=${pct(passes, turns)}% skipped=${skips} repeats=${duplicates}`,
  );
  if (focus) return;
  console.info(
    `cut singles=${singles} pairs=${pairs} daredevil paid=${paid} runaway restricted moves=${restricted}`,
  );
  console.info("card      taken   played   played/taken   triggers");
  for (const [card, { picked, played, triggered }] of cards) {
    console.info(card, picked, played, picked ? `${pct(played, picked)}%` : "-", triggered);
  }
}

const [games = "200", targets = "-", offset = "0"] = process.argv.slice(2);
const count = Number(games);
const start = Number(offset);
if (!Number.isSafeInteger(count) || count <= 0 || !Number.isSafeInteger(start) || start < 0)
  throw new Error("Expected a positive game count and a nonnegative first seed");
const ids = targets === "all" ? CARD_IDS : targets.split(",");
for (const id of ids) {
  if (id !== "-" && !isCardId(id)) throw new Error(`Unknown card ${id}`);
  series(count, start, id === "-" ? null : id);
}
