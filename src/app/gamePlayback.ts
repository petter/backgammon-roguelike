import { gsap } from "gsap";

import { haptics } from "../audio/haptics.ts";
import { sfx } from "../audio/sfx.ts";
import type { Player } from "../core/board.ts";
import { CARDS } from "../core/cards.ts";
import { type GameEvent, HAND_LIMIT } from "../core/game.ts";
import type { PlayerView } from "../core/view.ts";
import type { CheckersView } from "../render/checkers.ts";
import type { DiceRoll } from "../render/dice.ts";
import { shake, tossAll } from "../render/effects.ts";
import { IMPACT_AT, prefersLessMotion } from "../ui/gameOver.ts";
import { throwFor } from "./diceRolls.ts";
import type { GameScreenDeps } from "./gameScreen.ts";
import { coinReveal, playedReveal, revealFor } from "./reveals.ts";

/** When a revealed card turns up: after the move or throw that set it off has landed. */
const REVEAL_AT = 0.4;
/** Between cards revealed by one update, which line up side by side. */
const REVEAL_STAGGER = 0.25;

interface Playback extends Pick<GameScreenDeps, "stage" | "hud" | "reveal"> {
  local: boolean;
  name: (player: Player) => string;
  throwDice: (roll: DiceRoll, player: Player, state: PlayerView["board"], delay?: number) => void;
  settleDice: (values: number[] | null) => void;
}

/** The same event choreography for both seats and pass-and-play. */
export function createPlayback({
  stage,
  hud,
  reveal,
  local,
  name,
  throwDice,
  settleDice,
}: Playback) {
  /**
   * Until when, by `performance.now()`, a checker a revealed card sent off is still on its
   * way. Moving it sooner would cut its trip short, so the board waits.
   */
  let heldUntil = 0;
  /** The board's shake when the game is won, waiting for the result screen to land. */
  let finale: gsap.core.Tween | null = null;

  /** Plays events back as animation and returns the line to show for them, if any. */
  const play = (events: GameEvent[], pieces: CheckersView, next: PlayerView): string => {
    const you = next.you;
    let text = "";
    let quaked = false;
    let tandem = false;
    let stagger = 0;
    /** Board events after a revealed card wait until it has turned face up. */
    let after = 0;
    let revealed = 0;
    /** Dice a card changes wait until the coin that decided how has landed. */
    let tossed = 0;
    /** Points where a hit has its own sound, so the hitter's landing there is not heard twice. */
    const struck = new Set<number>();
    const whose = (player: Player) => (!local && player === you ? "Your" : `${name(player)}'s`);
    const turnUp = (event: GameEvent) => {
      const shown = revealFor(event, whose);
      if (!shown) return 0;
      return reveal.show(shown, REVEAL_AT + REVEAL_STAGGER * revealed++);
    };
    const who = (player: Player) => (!local && player === you ? "You" : name(player));
    /** Holds up a card as it is played, at once: nothing on the board waits for it. */
    const holdUp = (event: GameEvent) => {
      const shown = playedReveal(event, who);
      if (shown) reveal.show(shown, REVEAL_STAGGER * revealed++);
    };
    for (const event of events) {
      if (event.type === "pieceMoved") {
        const landing = pieces.apply(event, stagger);
        if (tandem) {
          stagger = 0.09;
          heldUntil = Math.max(heldUntil, performance.now() + landing.at * 1000);
        }
        if (event.to === "off") sfx.bearOff(landing.at);
        else if (!struck.has(event.to)) sfx.checkerLands(landing.at, landing.stacked);
        // Felt only for the player's own checkers: the opponent's would buzz in an idle hand.
        if (local || event.player === you) {
          if (event.to === "off") haptics.bearOff(landing.at);
          else if (!struck.has(event.to)) haptics.checkerLands(landing.at);
        }
      } else if (event.type === "hit") {
        const landing = pieces.apply(event, after);
        const lands = landing.at;
        if (after > 0) heldUntil = Math.max(heldUntil, performance.now() + lands * 1000);
        // The blow lands with the hitter, or as the revealed card that made it turns up.
        struck.add(event.point);
        sfx.hit(after > 0 ? after : 0.4, lands);
        haptics.hit(after > 0 ? after : 0.4);
        // A quake already shook the board; a second shake would cut it short. A hit a
        // revealed card made shook the board as the card turned up.
        if (!quaked && after === 0) shake(stage.world, 0.6, 0.4);
      } else if (event.type === "cardPlayed") {
        holdUp(event);
        text = `${name(event.player)} played ${CARDS[event.card].name}`;
        sfx.cardPlayed();
        tandem = event.card === "tandem";
        if (event.card === "quake") {
          quaked = true;
          shake(stage.world, 1.4);
          tossAll(pieces.all());
          sfx.boardThump(1.4);
          sfx.clatter(1);
        }
      } else if (event.type === "shieldRaised") {
        sfx.shield();
      } else if (event.type === "hexCast") {
        sfx.hexCast();
        text = `${name(event.player)} is hexed: ${CARDS[event.card].name}`;
      } else if (event.type === "hexWarded") {
        const ward = `${name(event.player)}'s ${CARDS[event.ward].name}`;
        const hex = CARDS[event.card].name;
        text = event.ward === "mirror" ? `${ward} throws ${hex} back` : `${ward} blocks ${hex}`;
        sfx.hexWarded();
      } else if (event.type === "hexStruck") {
        sfx.hexStruck(turnUp(event));
        text =
          event.card === "backstep"
            ? `Backstep: ${name(event.player)}'s next move goes backwards`
            : `${CARDS[event.card].name} bites ${name(event.player)}'s roll`;
      } else if (event.type === "hexLifted") {
        const freed = event.cards.map((card) => CARDS[card].name).join(" and ");
        text = `${name(event.player)} is free of ${freed}`;
        sfx.hexLifted();
      } else if (event.type === "offerSplit") {
        text = `${who(event.player)} split the offer`;
        sfx.cardFlick();
        if (!local && next.current === you) {
          sfx.yourTurn();
          haptics.yourTurn();
        }
      } else if (event.type === "pileChosen") {
        text = `${who(event.player)} took the ${event.pile === "single" ? "single card" : "pair"} · ${name(next.current)} rolls`;
        hud.notify(text);
        sfx.cardFlick();
      } else if (event.type === "trapSet") {
        sfx.trapSet();
        // In pass-and-play the other player is about to take the device: the trap stays secret.
        const set = local ? { ...event, card: null } : event;
        holdUp(set);
        text = set.card
          ? `${name(set.player)} set ${CARDS[set.card].name}, face down`
          : `${name(set.player)} set a trap`;
      } else if (event.type === "trapSprung") {
        text = `${name(event.player)}'s ${CARDS[event.card].name} springs!`;
        after = turnUp(event);
        shake(stage.world, 0.5, after);
        sfx.trapSprung(after);
      } else if (event.type === "coinFlipped") {
        text += event.heads ? ": heads!" : ": tails";
        const coin = coinReveal(event, whose);
        if (coin) {
          const delay = REVEAL_STAGGER * revealed++;
          tossed = reveal.toss(coin, delay);
          sfx.coin(event.heads, delay, Math.max(tossed - delay, 0.1));
        }
      } else if (event.type === "diceRolled" || event.type === "diceChanged") {
        // A card changing the dice throws them again, once a coin deciding how has landed.
        const roll = throwFor(events, event);
        const delay = event.type === "diceChanged" ? tossed : 0;
        if (roll) throwDice(roll, event.player, next.board, delay);
        if (event.type === "diceChanged" && event.doubled && text) text += ": doubles!";
      } else if (event.type === "turnEnded") {
        settleDice(null);
        // Online, the wait is over: the player may have looked away.
        if (!local && event.next === you) {
          sfx.yourTurn();
          haptics.yourTurn();
        } else sfx.turnEnded();
      } else if (event.type === "cardsOffered" && event.cards) {
        sfx.cardsDealt(event.cards.length);
      } else if (event.type === "handFull") {
        // A notice, not the message line: the roll that follows by itself would clear that.
        hud.notify(`${whose(event.player)} hand is full (${HAND_LIMIT} cards): no pick this turn`);
      } else if (event.type === "cardPicked") {
        sfx.cardFlick();
        if (event.player !== you) text = `${name(event.player)} picked a card`;
      } else if (event.type === "rematchOffered" && event.player !== you) {
        sfx.rematchOffered();
      } else if (event.type === "gameWon") {
        const victory = local || event.winner === you;
        sfx.result(victory, prefersLessMotion() ? 0.15 : IMPACT_AT);
        haptics.result(victory, prefersLessMotion() ? 0.15 : IMPACT_AT);
        // The board takes the blow when the result screen's crest strikes down.
        finale?.kill();
        if (!prefersLessMotion()) {
          finale = gsap.delayedCall(IMPACT_AT, () => {
            shake(stage.world, 1.8);
            tossAll(pieces.all(), 1.8);
          });
        }
      } else if (event.type === "gameStarted") {
        // A rematch: everything goes back to the starting position.
        finale?.kill();
        reveal.clear();
        pieces.reset(next.board);
        settleDice(null);
        sfx.matchStarted();
        text = `New game: ${name(event.first)} starts`;
      }
    }
    return text;
  };

  return {
    play,
    held: () => performance.now() < heldUntil,
    stop: () => finale?.kill(),
  };
}
