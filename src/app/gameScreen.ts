import { gsap } from "gsap";

import { haptics, tapTicks } from "../audio/haptics.ts";
import { sfx } from "../audio/sfx.ts";
import { type Player } from "../core/board.ts";
import { diceToPlay, legalMoves, possibleMoves } from "../core/game.ts";
import { cardTargets, needsTarget } from "../core/targets.ts";
import { isUntouched, type PlayerView } from "../core/view.ts";
import type { LobbyView } from "../net/protocol.ts";
import type { Session, SessionHandlers, SessionUpdate } from "../net/session.ts";
import type { BoardView } from "../render/board.ts";
import { CheckersView } from "../render/checkers.ts";
import { type DiceRoll, type DieSlot, DiceView } from "../render/dice.ts";
import { obstaclesOf } from "../render/layout.ts";
import type { Stage } from "../render/stage.ts";
import type { Coach } from "../ui/coach.ts";
import type { Hud } from "../ui/hud.ts";
import { marksFor } from "../ui/marks.ts";
import type { RevealView } from "../ui/reveal.ts";
import type { TableView } from "../ui/table.ts";
import { rollsByItself } from "./autoRoll.ts";
import { createAwayTracker } from "./awayTracker.ts";
import { type Aim, boardChoices, pointChoice } from "./boardChoices.ts";
import { createCoaching } from "./coaching.ts";
import { physical } from "./diceRolls.ts";
import { createPlayback } from "./gamePlayback.ts";

const byValue = (x: number, y: number) => x - y;

/** Whether two sets of dice hold the same values, in any order. */
function sameDice(a: number[], b: number[]): boolean {
  return a.length === b.length && a.toSorted(byValue).join(",") === b.toSorted(byValue).join(",");
}

const COLOR_NAMES = { white: "White", black: "Black" } as const;

export interface GameScreenDeps {
  stageEl: HTMLElement;
  stage: Stage;
  board: BoardView;
  hud: Hud;
  coach: Coach;
  reveal: RevealView;
  table: TableView;
}

export interface GameScreenOptions {
  /** Hot-seat: both players use this screen, so the camera stays put. */
  local: boolean;
  connect: (handlers: SessionHandlers) => Session;
  /** The room exists but the second player has not joined. */
  onWaiting: (lobby: LobbyView) => void;
  onStarted: () => void;
  /** The session ended for good, for example because the room is gone. */
  onFatal: (message: string) => void;
  /** The player wants to go back to the start screen. */
  onLeave: () => void;
}

/**
 * Where each thrown die should fly to: its face in the HUD. Doubles show four faces for two
 * dice, so each die then lands between the two faces it stands for.
 */
function slotsFor(faces: DOMRect[], count: number): DieSlot[] {
  const per = faces.length === count * 2 ? 2 : 1;
  return Array.from({ length: count }, (_, i) => faces.slice(i * per, i * per + per)).flatMap(
    (group) => {
      const first = group[0];
      const last = group.at(-1);
      if (!first || !last) return [];
      return [
        { x: (first.left + last.right) / 2, y: (first.top + first.bottom) / 2, size: first.height },
      ];
    },
  );
}

/** Milliseconds from a turn's roll coming up to the dice being thrown for the player. */
const AUTO_ROLL_MS = 450;

const sideOf = (player: Player) => (player === "white" ? 1 : -1);

/**
 * Drives one game: turns session updates into animation and HUD state, and pointer and key
 * input into commands. Returns a function that tears it all down.
 */
export function runGame(deps: GameScreenDeps, options: GameScreenOptions): () => void {
  const { stageEl, stage, board, hud, coach, reveal, table } = deps;
  const listeners = new AbortController();
  /** On iPhone, a tick for each tap on the board while a tap there can move a checker. */
  const ticks = tapTicks(stageEl);
  let view: PlayerView | null = null;
  let lobby: LobbyView | null = null;
  let checkers: CheckersView | null = null;
  let selected: number | "bar" | null = null;
  let aim: Aim | null = null;
  let message = "";
  /** The latest update carried the winning move itself, so the result screen makes an entrance. */
  let justWon = false;
  let offline = false;
  const away = createAwayTracker({
    onBanner: (state) => hud.setOpponentAway(state),
    onOnlineChange: (online) => {
      if (!options.local) hud.setOpponentOnline(online);
    },
    onReconnected: (opponentName) => hud.notify(`${opponentName} reconnected`),
  });
  const coaching = createCoaching(
    { stage, board, coach },
    options.local,
    (shown) => {
      // The card pick waits for the coach, so it must come up now. Otherwise the HUD is left
      // alone: this runs on the very press that dismissed the card, and a redraw would
      // replace the hand card that press is about to click.
      if (shown.phase === "pick" || shown.phase === "split" || shown.phase === "choose") refresh();
      // So does a roll the dice would make by themselves.
      else autoRoll();
    },
    () => rolling,
  );

  const dice = new DiceView(stage.lens, (count) => slotsFor(hud.diceFaces(), count));
  dice.onKnock = (speed) => sfx.dieKnock(speed);
  stage.world.add(dice.group);
  /** The room was waiting for the opponent on this screen, so the game starting is news. */
  let waited = false;
  /**
   * Whether dice are in the air. Set by the throw itself and cleared when its animation
   * reports that it has finished, so the result can never show before the dice have landed,
   * however the animation was delayed.
   */
  let rolling = false;
  /** The throw about to be made for the player, and whether this roll has been asked for. */
  let autoTimer: ReturnType<typeof setTimeout> | undefined;
  let rollAsked = false;
  const cancelAutoRoll = () => {
    clearTimeout(autoTimer);
    autoTimer = undefined;
  };

  /** A throw waiting for something to land first, as a tossed coin that decides the dice. */
  let pendingThrow: gsap.core.Tween | null = null;
  /**
   * Throws the dice for a result the server has already decided, `delay` seconds from now,
   * then waits for them. They count as in the air from now on.
   */
  const throwDice = (roll: DiceRoll, player: Player, state: PlayerView["board"], delay = 0) => {
    pendingThrow?.kill();
    pendingThrow = null;
    rolling = true;
    // Taps do nothing until the dice land, so they should not tick.
    ticks.arm(false);
    const go = () => {
      pendingThrow = null;
      sfx.diceThrown();
      const played = physical(roll.played ?? roll.thrown);
      const shown = { ...roll, thrown: physical(roll.thrown), played };
      dice.throw(shown, sideOf(player), obstaclesOf(state), Math.random, () => {
        rolling = false;
        sfx.diceSettled();
        coaching.landed();
        refresh();
      });
    };
    if (delay > 0) pendingThrow = gsap.delayedCall(delay, go);
    else go();
  };
  /** Takes the dice away, or notes them as already thrown. Either way nothing is in the air. */
  const settleDice = (values: number[] | null) => {
    pendingThrow?.kill();
    pendingThrow = null;
    rolling = false;
    if (values && values.length > 0) dice.show(physical(values));
    else dice.clear();
  };

  const myTurn = () => view !== null && view.phase !== "over" && view.current === view.you;
  const name = (player: Player) => lobby?.players[player]?.name ?? player;

  /** Redraws everything that depends on the view and the selection. */
  const refresh = () => {
    if (!view || !lobby || !checkers) return;
    // Nothing can be done with a roll until the dice have come to rest.
    const moves = myTurn() && !rolling && !aim ? legalMoves(view) : [];
    if (!aim) {
      if (moves.length > 0 && view.board.bar[view.current] > 0) selected = "bar";
      if (!moves.some((m) => m.from === selected)) selected = null;
    }
    board.setHints(boardChoices(view, moves, selected, aim));
    ticks.arm(myTurn() && !rolling && view.phase === "move");
    if (selected === null) checkers.lift(null);
    else if (selected === "bar") checkers.lift({ kind: "bar", player: view.current });
    else checkers.lift({ kind: "point", index: selected });
    hud.render({
      view,
      lobby,
      myTurn: myTurn(),
      aim: aim && { card: aim.card, selected: selected !== null },
      canEnd: myTurn() && !aim && !rolling && view.phase === "move" && moves.length === 0,
      rolling,
      local: options.local,
      message,
      justWon,
      coaching: coaching.active(),
      opponentOnline: options.local || away.isOnline(),
    });
    autoRoll();
    // What lies on the table in front of each player, for both of them to see.
    table.render(
      (["white", "black"] as const).map((player) => ({
        player,
        owner: !options.local && player === view?.you ? "you" : name(player),
        marks: view ? marksFor(view, player) : [],
      })),
    );
  };

  const playback = createPlayback({
    stage,
    hud,
    reveal,
    local: options.local,
    name,
    throwDice,
    settleDice,
  });

  const onUpdate = (update: SessionUpdate) => {
    lobby = update.lobby;
    if (!update.view) {
      waited = true;
      options.onWaiting(update.lobby);
      return;
    }
    const starting = !view;
    // The opponent sitting down, or a fresh game begun here; not a return to one under way.
    if (starting && (waited || update.events.length > 0 || isUntouched(update.view))) {
      sfx.matchStarted();
    }
    // A game that was over and now is not has been replaced by a rematch, even when the
    // update is a snapshot without the rematch's events, as after a reconnect.
    const rematched =
      (view?.phase === "over" && update.view.phase !== "over") ||
      update.events.some((event) => event.type === "gameStarted");
    if (starting) {
      options.onStarted();
      if (!options.local) stage.setSeat(update.view.you);
    }
    message = "";
    justWon = update.events.some((event) => event.type === "gameWon");
    if (checkers) {
      message = playback.play(update.events, checkers, update.view);
    } else {
      checkers = new CheckersView(update.view.board);
      stage.world.add(checkers.group);
    }
    // Dice belong to the move phase. An update without events is a snapshot: a reload, a
    // reconnect or a resync after something was missed. The dice on the board may then be
    // missing or out of date, so they are set down to match what the snapshot says is left.
    const { phase, dice: remaining } = update.view;
    const snapshot = update.events.length === 0;
    if (phase !== "move") settleDice(null);
    else if (snapshot && (rolling || !sameDice(dice.values, physical(remaining)))) {
      // Also when a throw is still in the air: a snapshot carries no throw to wait for.
      settleDice(remaining);
    }
    if (starting && !options.local) message = `You are playing ${COLOR_NAMES[update.view.you]}`;
    // Missed or unexpected events: snap to the truth instead of drifting.
    if (!checkers.matches(update.view.board)) checkers.reset(update.view.board);
    // A pass-and-play handover: a card the last player was studying up close goes away.
    if (options.local && view && view.current !== update.view.current) table.dismiss();
    // A roll that has come and gone may be thrown for the player again next time.
    if (update.view.phase !== "roll") rollAsked = false;
    coaching.update(view, update.view, starting || rematched);
    view = update.view;
    aim = null;
    selected = null;
    refresh();
    const other: Player = update.view.you === "white" ? "black" : "white";
    away.setGame(!options.local && update.view.phase !== "over", name(other));
  };

  const session = options.connect({
    onUpdate,
    onPresence: (presence) => {
      if (!options.local) away.onPresence(presence);
    },
    onError(text, fatal) {
      if (fatal) return options.onFatal(text);
      away.onClaimError();
      // Whatever was asked was refused: the roll may be asked for again, by hand.
      rollAsked = false;
      sfx.denied();
      haptics.denied();
      // The server said no. Shown as a notice, so it is seen whatever else is on screen.
      hud.notify(text);
    },
    onStatus(next) {
      // Losing the server is said loudly and at once; so is getting it back.
      const lost = next === "reconnecting";
      if (lost === offline) return;
      offline = lost;
      hud.setOffline(offline);
      if (!offline) hud.notify("Back online");
      // No throw is made into a dead connection; once back, the roll is looked at afresh,
      // as a reconnect that missed nothing brings no update to do it. A roll asked for as
      // the line went may never have arrived, and no answer will come for it: ask again.
      // If it did arrive, the reconnect brings the roll itself, and nothing is asked twice.
      if (offline) {
        cancelAutoRoll();
        rollAsked = false;
      } else autoRoll();
    },
  });

  /** Asks for the roll once, whether by hand or by itself, until the server answers. */
  const roll = () => {
    if (rollAsked || !myTurn() || view?.phase !== "roll") return;
    rollAsked = true;
    cancelAutoRoll();
    session.send({ type: "roll" });
  };
  /** Leave the throw until the draft and any guide have finished. */
  function autoRoll() {
    if (autoTimer !== undefined || rollAsked || offline || !view || coaching.active()) return;
    if (!rollsByItself(view)) return;
    autoTimer = setTimeout(() => {
      autoTimer = undefined;
      if (offline || !view || coaching.active() || !rollsByItself(view)) return;
      roll();
    }, AUTO_ROLL_MS);
  }
  const end = () => {
    if (!aim && myTurn() && !rolling && view?.phase === "move") session.send({ type: "endTurn" });
  };
  const cancelAim = () => {
    aim = null;
    selected = null;
    refresh();
  };
  hud.actions = {
    onRoll: roll,
    onEnd: end,
    onPlay: (index) => {
      if (!view || rolling || !myTurn()) return;
      const card = view.hand[index];
      if (!card || !needsTarget(card)) return session.send({ type: "playCard", index });
      aim = { card, index, choices: cardTargets(view, card) };
      selected = null;
      sfx.select();
      haptics.select();
      refresh();
    },
    onCancel: cancelAim,
    onSplit: (index) => session.send({ type: "splitOffer", index }),
    onChoose: (pile) => session.send({ type: "choosePile", pile }),
    onBlocked: (reason) => {
      sfx.denied();
      haptics.denied();
      hud.notify(reason);
    },
    onPick: (index) => session.send({ type: "pickCard", index }),
    onClaimVictory: () => {
      if (!options.local && away.beginClaim(offline)) session.send({ type: "claimVictory" });
    },
    onRematch: () => {
      if (view?.phase === "over") session.send({ type: "rematch" });
    },
    onLeave: options.onLeave,
  };

  stageEl.addEventListener(
    "pointerdown",
    (event) => {
      if (!view || !myTurn() || view.phase !== "move") return;
      if (rolling || playback.held()) return;
      const target = stage.pick(event.clientX, event.clientY);
      if (aim) {
        const choice = pointChoice(aim, selected, target?.kind === "point" ? target.index : null);
        if (choice !== null && typeof choice === "object") {
          session.send({ type: "playCard", index: aim.index, ...choice });
          return;
        }
        selected = choice;
        if (selected !== null) {
          sfx.select();
          haptics.select();
        }
        refresh();
        return;
      }
      const moves = legalMoves(view);

      if (selected !== null && target && target.kind !== "bar") {
        const to = target.kind === "point" ? target.index : "off";
        // With several dice reaching the same spot, spend the smallest.
        const [move] = moves
          .filter((m) => m.from === selected && m.to === to)
          .toSorted((a, b) => a.die - b.die);
        if (move) {
          session.send({ type: "move", from: move.from, to: move.to, die: move.die });
          selected = null;
          refresh();
          return;
        }
      }
      selected = target?.kind === "point" ? target.index : null;
      // Picking a checker that can move, not just any point, is acting on the lesson.
      if (selected !== null && moves.some((m) => m.from === selected)) {
        coaching.picked();
        sfx.select();
        haptics.select();
      }
      // A move a die allows but the rules do not: say why, or it just looks broken.
      const from = selected ?? (view.board.bar[view.current] > 0 ? "bar" : null);
      if (
        from !== null &&
        !moves.some((m) => m.from === from) &&
        possibleMoves(view).some((m) => m.from === from)
      ) {
        sfx.denied();
        haptics.denied();
        if (view.running !== null && moves.some((m) => m.from === view?.running))
          hud.notify("Runaway · Move the checker with the red ring first");
        else
          hud.notify(
            diceToPlay(view) === 1
              ? "You must play the higher die when only one can be played"
              : "Moving that checker first would waste a die. Use as many dice as you can.",
          );
      }
      refresh();
    },
    { signal: listeners.signal },
  );

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat || event.target instanceof HTMLInputElement) return;
      if (event.code === "Escape" && aim) return cancelAim();
      // A focused button keeps its own keys: Space and Enter press it, as on any page.
      // Without this, Space on a focused card would roll instead of picking or playing it.
      const onButton = event.target instanceof HTMLButtonElement && !event.target.disabled;
      if (event.code === "Space" && onButton) return;
      if (event.code === "Space") {
        event.preventDefault();
        roll();
      } else if (event.code === "KeyE") {
        end();
      } else if (event.code === "KeyD" && import.meta.env.DEV) {
        // Development only: fake a dropped connection.
        session.drop();
      }
    },
    { signal: listeners.signal },
  );

  return () => {
    cancelAutoRoll();
    away.stop();
    coaching.stop();
    playback.stop();
    reveal.clear();
    table.clear();
    session.close();
    listeners.abort();
    ticks.stop();
    hud.actions = null;
    hud.setOffline(false);
    hud.setOpponentAway(null);
    board.setHints();
    if (checkers) stage.world.remove(checkers.group);
    settleDice(null);
    stage.world.remove(dice.group);
    stage.setSeat("white");
  };
}
