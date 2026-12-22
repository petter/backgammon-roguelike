import type { Player } from "../core/board.ts";
import { CHARACTERS, type CharacterId, DEFAULT_CHARACTER } from "../core/characters.ts";
import { cardBlock, HAND_LIMIT } from "../core/game.ts";
import type { TargetCard } from "../core/targets.ts";
import type { PlayerView } from "../core/view.ts";
import type { LobbyView } from "../net/protocol.ts";
import { createCard, fanCard } from "./card.ts";
import { createAim, createDraft } from "./cardActions.ts";
import { characterArt } from "./characterArt.ts";
import { el } from "./dom.ts";
import { createGameOver } from "./gameOver.ts";

export interface HudActions {
  onRoll: () => void;
  onEnd: () => void;
  onPlay: (handIndex: number) => void;
  /** The player tried a card that cannot be played now; `reason` says why. */
  onBlocked: (reason: string) => void;
  onCancel: () => void;
  onSplit: (index: number) => void;
  onChoose: (pile: "single" | "pair") => void;
  onPick: (offerIndex: number) => void;
  /** Claims victory once the opponent has remained disconnected past the grace period. */
  onClaimVictory: () => void;
  /** Asks to play again once the game is over. */
  onRematch: () => void;
  /** Goes back to the start screen. */
  onLeave: () => void;
}

export interface OpponentAwayState {
  name: string;
  /** Whole seconds left until victory may be claimed; `0` means claimable right now. */
  secondsLeft: number;
  /** Remaining countdown fraction in [0, 1]. */
  progress: number;
  /** Whether a claim command is currently in flight. */
  claiming: boolean;
}

export interface HudModel {
  view: PlayerView;
  lobby: LobbyView;
  /** Whether the viewer may act now. */
  myTurn: boolean;
  /** Whether ending the turn is allowed: rolled, and no move left. */
  canEnd: boolean;
  aim: { card: TargetCard; selected: boolean } | null;
  /** The dice are still in the air: their result is not shown or usable yet. */
  rolling: boolean;
  /** Both seats share this screen, so name the player instead of saying "you". */
  local: boolean;
  message: string;
  /** The game was won in the latest update, as it happened rather than from a snapshot. */
  justWon: boolean;
  /** The coach has the screen: the card pick waits until it is done. */
  coaching: boolean;
  /** Whether the opponent currently has an active connection (always true in local play). */
  opponentOnline: boolean;
}

export interface Hud {
  /** Swapped out when a new game starts. */
  actions: HudActions | null;
  render: (model: HudModel) => void;
  /** Tells the player something briefly, without redrawing anything. */
  notify: (text: string) => void;
  /** Shows or hides the banner that says the connection to the server is lost. */
  setOffline: (offline: boolean) => void;
  /** Updates the opponent-disconnected banner without redrawing the hand or board. */
  setOpponentAway: (away: OpponentAwayState | null) => void;
  /** Updates only the opponent chip and result controls, preserving card keyboard focus. */
  setOpponentOnline: (online: boolean) => void;
  /** Where each die face in the HUD is on screen, in order; laid out even while hidden. */
  diceFaces: () => DOMRect[];
  show: () => void;
  hide: () => void;
}

/**
 * A hand card grows to full size when pointed at. This works out how far it must slide
 * sideways so that the full-size card stays inside the window, and hands that to the CSS.
 */
function keepOnScreen(card: HTMLElement): void {
  // Held a little askew, its corners reach some pixels further out than its sides.
  const margin = 14;
  const half = card.offsetWidth / 2;
  // Layout position, which the scaling does not move: the card grows about this centre. Both
  // are told in the card's own measure, which on a sharp screen is `--fine` times the window's.
  const fine = Number(getComputedStyle(card).getPropertyValue("--fine")) || 1;
  const origin = card.offsetParent?.getBoundingClientRect().left ?? 0;
  const centre = origin + (card.offsetLeft + half) * fine;
  const least = margin + half - centre;
  const most = window.innerWidth - margin - half - centre;
  card.style.setProperty("--shift", `${Math.max(least, Math.min(0, most))}px`);
}

interface ChipModel {
  player: Player;
  name: string;
  character: CharacterId;
  wins: number;
  /** Whether any game of this match has been won yet; until then no score is shown. */
  scored: boolean;
  you: boolean;
  active: boolean;
  hand: number;
  shielded: boolean;
  away: boolean;
}

/** One player's colour, name and state. The player on turn is outlined. */
function playerChip(model: ChipModel): HTMLElement {
  const chip = document.createElement("div");
  chip.className = `player${model.active ? " active" : ""}${model.away ? " away" : ""}`;
  const dot = document.createElement("span");
  dot.className = `dot ${model.player}`;
  const portrait = document.createElement("span");
  portrait.className = "portrait";
  portrait.title = CHARACTERS[model.character].name;
  portrait.innerHTML = characterArt(model.character);
  const label = document.createElement("strong");
  label.textContent = model.you ? `${model.name} (you)` : model.name;
  const colour = document.createElement("span");
  const colourName = model.player === "white" ? "White" : "Black";
  // In hot-seat play the players are simply called White and Black; do not say it twice.
  colour.textContent = model.name === colourName ? "" : colourName;
  const details = document.createElement("span");
  details.className = "quiet";
  // Out of the most a hand holds, so a full hand reads as full rather than as a number.
  const parts = [`${model.hand}/${HAND_LIMIT} cards`];
  if (model.shielded) parts.push("shielded");
  if (model.away) parts.push("left");
  details.textContent = parts.join(", ");
  chip.append(portrait, dot, label, colour, details);
  if (model.scored) {
    const wins = document.createElement("span");
    wins.className = "wins";
    wins.textContent = String(model.wins);
    wins.title = `${model.wins} ${model.wins === 1 ? "game" : "games"} won`;
    chip.append(wins);
  }
  return chip;
}

function turnText(model: HudModel, name: (player: Player) => string): string {
  const { view, myTurn, local } = model;
  if (view.phase === "over" && view.winner) {
    return !local && view.winner === view.you ? "You win!" : `${name(view.winner)} wins`;
  }
  const doing = {
    pick: "pick a card",
    split: "split the offer",
    choose: "choose a pile",
    roll: "roll",
    move: "move",
    over: "",
  }[view.phase];
  if (!myTurn) return `Waiting for ${name(view.current)} to ${doing}`;
  return local ? `${name(view.current)}: ${doing}` : `Your turn: ${doing}`;
}

export function createHud(): Hud {
  const root = el("hud");
  const turn = el("turn");
  const dice = el("dice");
  const message = el("message");
  const players = el("players");
  const opponentHand = el("opponent-hand");
  const awayBanner = el("opponent-away");
  const awayTitle = el("away-title");
  const awayDetail = el("away-detail");
  const claimVictory = el("claim-victory", HTMLButtonElement);
  const awayBar = el("away-bar");
  const awayAnnounce = el("away-announce");
  const offlineBanner = el("offline");
  const roll = el("roll", HTMLButtonElement);
  const end = el("end", HTMLButtonElement);
  const hand = el("hand");
  const offer = el("offer");
  const renderDraft = createDraft(() => hud.actions);
  const renderAim = createAim(() => hud.actions);
  const notice = el("notice");
  const gameOver = createGameOver({
    onRematch: () => hud.actions?.onRematch(),
    onLeave: () => hud.actions?.onLeave(),
  });
  let isOffline = false;
  let currentAway: OpponentAwayState | null = null;
  let announcedPhase: "waiting" | "claimable" | null = null;
  let lastModel: HudModel | null = null;

  const renderPlayers = (model: HudModel) => {
    const { view, lobby } = model;
    const name = (player: Player) => lobby.players[player]?.name ?? player;
    const other: Player = view.you === "white" ? "black" : "white";
    // Your own chip first; in hot-seat play the order stays fixed.
    const order: Player[] = model.local ? ["white", "black"] : [view.you, other];
    players.replaceChildren(
      ...order.map((player) =>
        playerChip({
          player,
          name: name(player),
          character: lobby.players[player]?.character ?? DEFAULT_CHARACTER,
          wins: view.wins[player],
          scored: view.wins.white + view.wins.black > 0,
          you: !model.local && player === view.you,
          active: view.phase !== "over" && view.current === player,
          hand: view.counts[player].hand,
          shielded: view.shielded[player],
          away: !model.local && player === other && !model.opponentOnline,
        }),
      ),
    );
  };

  const topRow = root.querySelector<HTMLElement>(".row");
  const bottomRow = root.querySelector<HTMLElement>(".row.bottom");
  /**
   * Tells the board how much of the window the HUD's rows take, so it is drawn between
   * them: on a phone the top strip wraps onto several lines, and long names wrap further.
   */
  const syncHudSpace = () => {
    const style = document.documentElement.style;
    const top = topRow?.getBoundingClientRect();
    const bottom = bottomRow?.getBoundingClientRect();
    if (root.hidden || !top || !bottom || top.height === 0) {
      style.removeProperty("--hud-top");
      style.removeProperty("--hud-bottom");
      return;
    }
    style.setProperty("--hud-top", `${Math.ceil(top.bottom + 8)}px`);
    style.setProperty("--hud-bottom", `${Math.ceil(window.innerHeight - bottom.top + 4)}px`);
  };
  if (typeof ResizeObserver !== "undefined") {
    const watchRows = new ResizeObserver(syncHudSpace);
    if (topRow) watchRows.observe(topRow);
    if (bottomRow) watchRows.observe(bottomRow);
  }
  window.addEventListener("resize", syncHudSpace);
  const syncAwaySpace = () => {
    if (awayBanner.hidden) {
      document.documentElement.style.removeProperty("--away-top");
      document.documentElement.style.removeProperty("--away-bottom");
      return;
    }
    const top = topRow ? Math.ceil(topRow.getBoundingClientRect().bottom + 8) : 0;
    if (top > 0) document.documentElement.style.setProperty("--away-top", `${top}px`);
    const bottom = Math.ceil(awayBanner.getBoundingClientRect().bottom + 8);
    if (bottom > 0) document.documentElement.style.setProperty("--away-bottom", `${bottom}px`);
  };
  if (typeof ResizeObserver !== "undefined") {
    const watchAway = new ResizeObserver(syncAwaySpace);
    watchAway.observe(awayBanner);
    if (topRow) watchAway.observe(topRow);
  }

  const syncAway = () => {
    if (!currentAway || isOffline) {
      awayBanner.hidden = true;
      syncAwaySpace();
      if (!currentAway) {
        announcedPhase = null;
        awayAnnounce.textContent = "";
      }
      return;
    }
    const claimable = currentAway.secondsLeft <= 0;
    awayBanner.hidden = false;
    awayBanner.classList.toggle("claimable", claimable);
    awayTitle.textContent = `${currentAway.name} left the game`;
    awayDetail.textContent = claimable
      ? "You may keep waiting or claim victory."
      : `You can claim victory in ${currentAway.secondsLeft}s`;
    claimVictory.hidden = !claimable;
    claimVictory.disabled = currentAway.claiming;
    claimVictory.textContent = currentAway.claiming ? "Claiming…" : "Claim victory";
    awayBar.hidden = claimable;
    awayBar.style.setProperty(
      "--away-progress",
      String(Math.max(0, Math.min(1, currentAway.progress))),
    );
    syncAwaySpace();
    const phase = claimable ? "claimable" : "waiting";
    if (phase !== announcedPhase) {
      announcedPhase = phase;
      awayAnnounce.textContent = claimable
        ? `${currentAway.name} left the game. You can now claim victory.`
        : `${currentAway.name} left the game. You can claim victory in ${currentAway.secondsLeft} seconds.`;
    }
  };
  /** The hand card a touch has raised to be read, and the hand it belongs to. */
  let raised: { index: number; hand: string } | null = null;
  /** The last press on a hand card, until it has become a click. */
  let pressed: PointerEvent | null = null;
  // A raised card has risen off the spot where it was tapped. That stays its own all the same, so
  // that a finger need not follow it to tap again and play it.
  const spot = document.createElement("span");
  spot.id = "hand-spot";
  spot.hidden = true;
  spot.addEventListener("click", () => hand.querySelector<HTMLElement>(".card-raised")?.click());
  hand.after(spot);
  const lower = () => {
    raised = null;
    spot.hidden = true;
    for (const card of hand.children) card.classList.remove("card-raised");
  };
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  /** What the dice faces show now, so they are only rebuilt (and pop) when that changes. */
  let diceShown = "";

  const hud: Hud = {
    actions: null,
    diceFaces: () => [...dice.children].map((face) => face.getBoundingClientRect()),
    render(model) {
      lastModel = model;
      const { view, lobby, myTurn } = model;
      const name = (player: Player) => lobby.players[player]?.name ?? player;
      const other: Player = view.you === "white" ? "black" : "white";

      // While the coach holds back the card pick, it does not also ask for one.
      const pickHeld = model.coaching && myTurn && view.phase === "pick";
      turn.textContent = pickHeld ? "" : turnText(model, name);
      // U+2680 is die face 1; the six faces are consecutive.
      const faces = view.dice.map((d) => String.fromCodePoint(0x267f + d));
      const diceNow = `${model.rolling ? "rolling" : "shown"}:${faces.join("")}`;
      if (diceNow !== diceShown) {
        // Faces arrive with a pop when the thrown dice fly into them. While the dice are
        // still in the air the faces are laid out but hidden, as somewhere for them to fly.
        const state = model.rolling ? "pending" : diceShown.startsWith("rolling") && "arrived";
        diceShown = diceNow;
        dice.replaceChildren(
          ...faces.map((face) => {
            const span = document.createElement("span");
            span.className = state ? `face ${state}` : "face";
            span.textContent = face;
            return span;
          }),
        );
      }
      message.textContent = model.message;
      renderPlayers(model);

      // The opponent's hand, face down: how many cards, never which ones or how rare.
      const held = view.counts[other].hand;
      opponentHand.replaceChildren(
        ...Array.from({ length: held }, (_, index) => {
          const back = document.createElement("span");
          back.className = "card-back";
          fanCard(back, index, held);
          return back;
        }),
      );
      opponentHand.setAttribute(
        "aria-label",
        `${name(other)} holds ${held} ${held === 1 ? "card" : "cards"}`,
      );

      roll.disabled = !(myTurn && view.phase === "roll");
      end.disabled = !model.canEnd;

      // A raised card stays raised through a redraw, as long as it is still the same hand.
      renderAim(model.aim);
      const concealed =
        Boolean(model.aim) || (model.local && (view.phase === "choose" || view.phase === "split"));
      hand.hidden = concealed;
      if (concealed) raised = null;
      const handKey = view.hand.join(",");
      if (raised && raised.hand !== handKey) raised = null;
      spot.hidden = !raised;
      hand.replaceChildren(
        ...(concealed ? [] : view.hand).map((card, index) => {
          // Why this card cannot be played now, if it cannot. Such a card still takes
          // clicks and key presses, so that trying it says why instead of doing nothing.
          const turnName = name(view.current);
          let blocked: string | null = `It is ${turnName}'s turn`;
          if (myTurn)
            blocked = model.rolling
              ? "Wait for the dice to land"
              : cardBlock(view, card, view.traps);
          else if (view.phase === "over") blocked = "The game is over";
          const button = createCard(card, () => {
            // A finger cannot point at a card without pressing it, so the first tap only
            // raises the card to be read; the second one plays it.
            const touch = pressed?.pointerType === "mouse" ? null : pressed;
            pressed = null;
            if (touch && raised?.index !== index) {
              lower();
              raised = { index, hand: handKey };
              keepOnScreen(button);
              button.classList.add("card-raised");
              spot.style.translate = `${touch.clientX}px ${touch.clientY}px`;
              spot.hidden = false;
              return;
            }
            if (blocked) hud.actions?.onBlocked(blocked);
            else hud.actions?.onPlay(index);
          });
          fanCard(button, index, view.hand.length);
          button.addEventListener("pointerdown", (event) => {
            pressed = event;
          });
          // A press that never becomes a click must not colour the next key press.
          button.addEventListener("pointercancel", () => {
            pressed = null;
          });
          button.addEventListener("keydown", () => {
            pressed = null;
          });
          if (raised?.index === index) button.classList.add("card-raised");
          button.addEventListener("pointerenter", () => keepOnScreen(button));
          button.addEventListener("focus", () => keepOnScreen(button));
          if (blocked) {
            button.classList.add("card-blocked");
            button.setAttribute("aria-disabled", "true");
            button.title = blocked;
          }
          return button;
        }),
      );
      for (const card of hand.querySelectorAll<HTMLElement>(".card-raised")) keepOnScreen(card);

      if (view.phase === "over") gameOver.render(model);
      else gameOver.hide();

      renderDraft(model);
      if (!awayBanner.hidden) syncAwaySpace();
    },
    notify(text) {
      notice.textContent = text;
      notice.hidden = false;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => {
        notice.hidden = true;
      }, 3500);
    },
    setOffline(offline) {
      isOffline = offline;
      offlineBanner.hidden = !offline;
      root.classList.toggle("offline", offline);
      syncAway();
    },
    setOpponentAway(away) {
      currentAway = away;
      syncAway();
    },
    setOpponentOnline(online) {
      if (!lastModel || lastModel.local || lastModel.opponentOnline === online) return;
      lastModel = { ...lastModel, opponentOnline: online };
      renderPlayers(lastModel);
      if (lastModel.view.phase === "over") gameOver.render(lastModel);
    },
    show() {
      root.hidden = false;
      syncHudSpace();
    },
    hide() {
      root.hidden = true;
      syncHudSpace();
      offer.hidden = true;
      gameOver.hide();
      lower();
      lastModel = null;
      notice.hidden = true;
      isOffline = false;
      currentAway = null;
      announcedPhase = null;
      awayBanner.hidden = true;
      syncAwaySpace();
      awayAnnounce.textContent = "";
      offlineBanner.hidden = true;
      root.classList.remove("offline");
    },
  };
  roll.addEventListener("click", () => hud.actions?.onRoll());
  end.addEventListener("click", () => hud.actions?.onEnd());
  claimVictory.addEventListener("click", () => hud.actions?.onClaimVictory());
  // A tap anywhere else puts a raised card back.
  document.addEventListener("pointerdown", (event) => {
    const kept = "#hand .card, #hand-spot";
    if (raised && !(event.target instanceof Element && event.target.closest(kept))) lower();
  });
  return hud;
}
