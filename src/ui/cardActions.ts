import { CARDS, type CardId } from "../core/cards.ts";
import type { TargetCard } from "../core/targets.ts";
import { createCard } from "./card.ts";
import { cardArt } from "./cardArt.ts";
import { el } from "./dom.ts";
import type { HudActions, HudModel } from "./hud.ts";

const guidance: Record<TargetCard, [string, string]> = {
  tandem: ["Choose a glowing pair.", "Choose an empty point for both checkers."],
  bribe: ["Choose a glowing enemy checker.", "Move it forward. You keep the die."],
  runaway: ["Choose an enemy to keep moving next turn.", ""],
  daredevil: [
    "Choose a threatened blot outside home.",
    "If it stays here until your next turn, it bears off.",
  ],
};

export function createAim(actions: () => HudActions | null) {
  const panel = el("aim");
  const art = el("aim-art");
  const title = el("aim-name");
  const line = el("aim-detail");
  const confirm = el("aim-confirm");
  el("aim-cancel").addEventListener("click", () => actions()?.onCancel());
  confirm.addEventListener("click", () => actions()?.onBet());
  return (aim: HudModel["aim"]) => {
    panel.hidden = !aim;
    if (!aim) return;
    art.innerHTML = cardArt(aim.card);
    title.textContent = CARDS[aim.card].name;
    line.textContent = guidance[aim.card][aim.selected ? 1 : 0];
    confirm.hidden = aim.card !== "daredevil" || !aim.selected;
  };
}

/** One focus stop per pile. The cards inside are illustrations of the choice. */
function pile(cards: CardId[], take: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "cut-pile";
  const label = document.createElement("strong");
  label.textContent = cards.length === 1 ? "Take the single" : "Take the pair";
  button.append(label);
  for (const id of cards) {
    const card = createCard(id, undefined, true);
    const face = document.createElement("span");
    face.className = card.className;
    face.append(...card.children);
    button.append(face);
  }
  button.addEventListener("click", take);
  return button;
}

export function createDraft(actions: () => HudActions | null) {
  const offer = el("offer");
  const heading = offer.querySelector("h2");
  const instructions = el("offer-instructions");
  const cards = el("offer-cards");
  return ({ view, myTurn, coaching, local, lobby }: HudModel) => {
    const { phase, current, cut } = view;
    const split = phase === "split";
    const choose = phase === "choose";
    const show =
      myTurn && view.offer.length > 0 && !coaching && (split || choose || phase === "pick");
    offer.hidden = !show;
    cards.replaceChildren();
    if (!show || !heading) return;
    const actor = local ? `${lobby.players[current]?.name ?? current} · ` : "";
    heading.textContent = split || choose ? `${actor}The Cut` : "Pick a card";
    instructions.hidden = !split && !choose;
    instructions.textContent = split
      ? "Set one card apart. Your opponent chooses a pile first."
      : "Take one pile. Your opponent keeps the other and rolls.";
    offer.classList.toggle("cut", split || choose);
    if (choose && cut?.single != null) {
      const single = cut.single;
      cards.append(
        pile(
          view.offer.filter((_, i) => i === single),
          () => actions()?.onChoose("single"),
        ),
        pile(
          view.offer.filter((_, i) => i !== single),
          () => actions()?.onChoose("pair"),
        ),
      );
    } else {
      cards.append(
        ...view.offer.map((card, index) =>
          createCard(
            card,
            () => (split ? actions()?.onSplit(index) : actions()?.onPick(index)),
            true,
          ),
        ),
      );
    }
  };
}
