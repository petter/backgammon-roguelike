import type { CardKind } from "../../core/cards.ts";

/**
 * The words of the "How to play" page on the start screen. Plain text only: it is set with
 * `textContent`, never parsed as HTML. Each card's own rules text comes from `CARDS` in
 * `src/core/cards.ts`, so it cannot drift from the card itself; this file says the rest.
 */

/** A paragraph, or a bulleted list when it is an array of short lines. */
export type RulesBlock = string | readonly string[];

export interface RulesSection {
  title: string;
  body: readonly RulesBlock[];
}

/** One or two sentences under the page heading. */
export const RULES_LEDE =
  "Classic backgammon with a deck of tavern cards at your elbow. Race your checkers home, read the board, and tip the odds with a well-timed play.";

/** Plain backgammon: the board, moving, hitting, bearing off, winning. */
export const BACKGAMMON_RULES: readonly RulesSection[] = [
  {
    title: "The aim",
    body: [
      "White and Black each start with 15 checkers in the standard layout across 24 points. You race in opposite directions toward your own home board, the last six points.",
      "Who moves first is chosen at random. Bear off all 15 checkers first to win: every win counts as one game.",
    ],
  },
  {
    title: "Moving",
    body: [
      "Roll two dice and move forward by each die's number. Each die is a separate move, though one checker may use both.",
      [
        "Empty point: always open.",
        "Your own point: stack as many checkers as you like.",
        "One enemy checker: open, and landing there hits it.",
        "Two or more enemy checkers: blocked.",
      ],
    ],
  },
  {
    title: "Hitting and the bar",
    body: [
      "Landing on a lone enemy checker sends it to the bar. Any checker on the bar must re-enter in your opponent's home board before you move elsewhere.",
      "Each die enters on its matching point there, if that point is open. Until every checker is back in, you can play only dice that bring one in.",
    ],
  },
  {
    title: "Bearing off",
    body: [
      "Once all your remaining checkers stand inside your home board, you may bear them off. A die that matches a checker's distance bears it off; a higher die may bear off your rearmost checker. Bear off all 15 to win.",
    ],
  },
  {
    title: "Doubles and using your dice",
    body: [
      "Rolling doubles plays that number four times instead of two.",
      [
        "Use as many dice as you legally can.",
        "If only one die fits and either could, play the higher one.",
        "Moves that waste a die are withheld: click a checker to see why.",
      ],
    ],
  },
];

/** What this game adds: the turn, the deck and hand, and how card types interact. */
export const ROGUELIKE_RULES: readonly RulesSection[] = [
  {
    title: "Your turn",
    body: [
      "You can play cards between checker moves.",
      [
        "Pick one of three different cards. With five in hand, you skip the pick.",
        "The dice roll automatically after the pick.",
        "Move checkers and play cards from your hand, in any order.",
        "End your turn once no checker move is left.",
      ],
    ],
  },
  {
    title: "Your deck and hand",
    body: [
      "Each player brings a shuffled 54-card deck with 4 copies of each common card, 3 of each uncommon, 2 of each rare, and 1 of each epic or legendary.",
      "Passed cards go to your discard pile, which reshuffles when the deck runs dry. Your hand holds up to five cards; you see only the backs of your opponent's.",
      [
        "Uncommon: pinstripe stock.",
        "Rare: silver edging.",
        "Epic: violet foil.",
        "Legendary: gold leaf.",
      ],
    ],
  },
  {
    title: "Hexes, wards and traps",
    body: [
      "A curse takes effect when your opponent next rolls. You cannot cast a hex they already bear. Iron Horseshoe blocks the next hex or brings you in from the bar.",
      "Runaway marks an enemy checker with a red ring. They must keep moving it while legal, even after it joins a stack. They choose the dice. Bar entry, Backstep and using as many dice as possible take priority. Once a different checker moves from a point, the chase ends.",
      "Set up to two different traps face down. Glass Mirror reflects a hex before Iron Horseshoe can block it. Only the caster's Horseshoe can stop the rebound. To dodge Counterpunch, hit with your last die or play Bulwark first.",
      "A reflected Runaway marks your rearmost checker on the board. Lead Weight takes half the high die after doubles and traps resolve. Any stolen die you banked arrives last.",
    ],
  },
  {
    title: "On the table",
    body: [
      "What lies in front of each player sits as cards at their edge of the board, rimmed in its kind's colour. Tap or click one to read it up close.",
      [
        "Violet: hexes waiting to bite.",
        "Silver: wards standing guard.",
        "Rust: traps, face down. Only their owner can turn one over to look.",
        "Gold: boons aiding that side.",
      ],
    ],
  },
  {
    title: "Playing cards",
    body: [
      "Play cards between moves after rolling. For Tandem and Bribe, choose a glowing checker and then a destination. Cancel or press Escape to put the card back.",
      "Second Wind can roll doubles when you reroll exactly two dice. Lucky Charm can match your last die if you have just one left. Other cards never turn a pair into four moves.",
      "Free moves still respect bar entry and Backstep. A card with no legal effect stays in your hand, and the game tells you why.",
      [
        "Touch screens: tap a card once to read, again to play.",
        "Keyboard: press Space to roll, and E to end your turn.",
      ],
    ],
  },
  {
    title: "Bets, bargains and the cut",
    body: [
      "Bribe moves an enemy toward their home using a copy of one of your remaining dice. Both players must be off the bar. Bulwark blocks Bribe. A bribed checker can join its own stack, but cannot hit or bear off.",
      "At the end of your turn, Daredevil can mark a lone checker outside your home that your opponent could hit with one die. Confirm the bet to end your turn. If the gold-ringed checker stays put, it bears off before your next pick. A hit or Bribe spoils the bet.",
      "The Cut waits until both players have room for two cards. On your opponent's next pick, they set one card apart from the other two. You see both piles and take one. They get the rest and roll.",
    ],
  },
  {
    title: "Matches and rematches",
    body: [
      "When a game ends, you are offered a rematch. Online it starts once both players accept; in pass and play, one press of Play again is enough. Seats and colours stay, decks are reshuffled, and the first player is random.",
      "Match scores sit beside each name, and character emblems are cosmetic only. If your opponent leaves and stays away, you may claim the win.",
    ],
  },
];

/** Heading over the list of every card. */
export const CARD_LIST_TITLE = "Every card";

/** One short line per card kind, shown above that kind's cards. */
export const KIND_LINES: Record<CardKind, string> = {
  Dice: "Changes the dice you have left to play.",
  Tactic: "Changes the board or protects your checkers.",
  Curse: "Hexes your opponent, biting on their next roll.",
  Ward: "Guards you against the next hex.",
  Trap: "Set face down: springs on what your opponent does.",
  Tempo: "Works on your card picks and hand.",
  Wild: "A gamble that can cut either way.",
};
