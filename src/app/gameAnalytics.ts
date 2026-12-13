import type { Player } from "../core/board.ts";
import { CARDS, type CardId, RARITIES, type Rarity } from "../core/cards.ts";
import { isUntouched, type PlayerView } from "../core/view.ts";
import type { SessionUpdate } from "../net/session.ts";
import { type CardMoment, type Events, type GameMode, identify, track } from "./analytics.ts";

/** From most to least common, so a higher index is rarer. */
const RARITY_ORDER = Object.keys(RARITIES) as Rarity[];

const rarityOf = (card: CardId): Rarity => CARDS[card].rarity;

/** The pick beside its offer, so analytics can tell whether the rarest card was taken. */
export function pickDetails(
  moment: CardMoment,
  card: CardId,
  offered: CardId[],
): Events["card_picked"] {
  const rarity = rarityOf(card);
  const offeredRarities = offered.map(rarityOf);
  const rarest = offeredRarities.reduce<Rarity | null>(
    (best, next) =>
      best === null || RARITY_ORDER.indexOf(next) > RARITY_ORDER.indexOf(best) ? next : best,
    null,
  );
  return {
    ...moment,
    card,
    rarity,
    offered,
    offered_rarities: offeredRarities,
    rarest_offered: rarest,
    picked_rarest: rarest === null ? null : rarity === rarest,
  };
}

/** Where in the match `side` is, from the view that came with the event. */
function momentOf(mode: GameMode, view: PlayerView, side: Player): CardMoment {
  return { mode, game: view.wins.white + view.wins.black + 1, turn: view.turn, side };
}

/** On one screen both sides are the same people, so there is no winning or losing to report. */
function outcomeOf(mode: GameMode, won: boolean): "won" | "lost" | "local" {
  if (mode === "local") return "local";
  return won ? "won" : "lost";
}

/**
 * Reports what happens in one game from the updates its screen receives. Online, each
 * seat reports only its own cards (the other seat's picks arrive hidden anyway), so a
 * card is counted once; on one screen both sides are reported.
 */
export function gameReporter(mode: GameMode): (update: SessionUpdate) => void {
  /** The cards last offered to each side, to report beside the one picked. */
  const offers: Partial<Record<Player, CardId[]>> = {};
  let seen = false;

  return ({ lobby, view, events }) => {
    if (!view) return;
    if (!seen) {
      // Online, the name this seat plays under, as the server keeps it. One screen has none.
      const name = lobby.players[lobby.you]?.name;
      if (mode !== "local" && name) identify(name);
      // A fresh game, not a return to one under way after a reload.
      if (isUntouched(view)) track("game_started", { mode });
    }
    seen = true;
    const mine = (player: Player) => mode === "local" || player === view.you;
    for (const event of events) {
      if (event.type === "cardsOffered" && event.cards && view.phase !== "split") {
        offers[event.player] = event.cards;
        if (mine(event.player)) {
          const moment = momentOf(mode, view, event.player);
          for (const card of event.cards) {
            track("card_offered", { ...moment, card, rarity: rarityOf(card) });
          }
        }
      } else if (event.type === "pileChosen" && mine(event.player)) {
        track("pile_chosen", { mode, pile: event.pile });
      } else if (event.type === "cardPicked" && event.card && mine(event.player)) {
        const moment = momentOf(mode, view, event.player);
        track("card_picked", pickDetails(moment, event.card, offers[event.player] ?? []));
      } else if (
        (event.type === "cardPlayed" || event.type === "trapSet") &&
        event.card &&
        mine(event.player)
      ) {
        track("card_played", { mode, card: event.card });
      } else if (event.type === "gameWon") {
        track("game_finished", {
          mode,
          outcome: outcomeOf(mode, event.winner === view.you),
          reason: view.winReason ?? "bearOff",
          game: view.wins.white + view.wins.black,
        });
      } else if (event.type === "gameStarted") {
        track("rematch_started", { mode });
      }
    }
    // A snapshot, after a reload say, carries the offer without the event that dealt it.
    if (view.phase === "pick" && view.offer.length > 0) offers[view.you] = view.offer;
  };
}
