/** Frequency in the deck. The most disruptive effects get the fewest copies. */
export const RARITIES = {
  common: { name: "Common", copies: 4 },
  uncommon: { name: "Uncommon", copies: 3 },
  rare: { name: "Rare", copies: 2 },
  epic: { name: "Epic", copies: 1 },
  legendary: { name: "Legendary", copies: 1 },
} as const;

export type Rarity = keyof typeof RARITIES;

/**
 * Printed on the card's type line. `Dice` cards change your roll; `Tactic` cards the board.
 * A `Curse` hexes the opponent's next roll; a `Ward` answers curses; a `Trap` is set face
 * down and springs on something the opponent does; `Tempo` works on your cards; `Wild` is
 * a gamble.
 */
export type CardKind = "Dice" | "Tactic" | "Curse" | "Ward" | "Trap" | "Tempo" | "Wild";

interface CardDefinition {
  name: string;
  kind: CardKind;
  rarity: Rarity;
  text: string;
}

/** Only rolled pairs play four times. Adjusting or splitting a die never makes doubles. */
export const CARDS = {
  reroll: {
    name: "Second Wind",
    kind: "Dice",
    rarity: "common",
    text: "Reroll all dice left. Reroll exactly two for a chance at doubles.",
  },
  shield: {
    name: "Bulwark",
    kind: "Tactic",
    rarity: "uncommon",
    text: "Protect your checkers from every hit until your next turn.",
  },
  charm: {
    name: "Lucky Charm",
    kind: "Dice",
    rarity: "rare",
    text: "Roll an extra die. With just one die left, a match makes doubles.",
  },
  quake: {
    name: "Quake",
    kind: "Tactic",
    rarity: "epic",
    text: "Hit one checker on each enemy point in your home, even on stacks.",
  },
  loaded: {
    name: "Loaded Die",
    kind: "Dice",
    rarity: "legendary",
    text: "Replace your lowest die with a 6 and a 1. No doubles.",
  },
  leadWeight: {
    name: "Lead Weight",
    kind: "Curse",
    rarity: "common",
    text: "Steal half their high die next roll, rounded down. Gain it as a die on yours.",
  },
  horseshoe: {
    name: "Iron Horseshoe",
    kind: "Ward",
    rarity: "uncommon",
    text: "On the bar, enter free as far as you can without hitting. Otherwise block a hex.",
  },
  tandem: {
    name: "Tandem",
    kind: "Tactic",
    rarity: "common",
    text: "Spend a die to move a stack of exactly two forward to an empty point.",
  },
  chisel: {
    name: "Chisel",
    kind: "Dice",
    rarity: "common",
    text: "Add 1 to your highest die, then split it as evenly as possible.",
  },
  quietStep: {
    name: "Quiet Step",
    kind: "Tactic",
    rarity: "common",
    text: "Move your back checker up to 8 for free. Land on the furthest ally in reach.",
  },
  looseBoard: {
    name: "Loose Board",
    kind: "Trap",
    rarity: "common",
    text: "Their next doubles play twice plus a 1, instead of four times.",
  },
  theCut: {
    name: "The Cut",
    kind: "Tempo",
    rarity: "uncommon",
    text: "They split their next offer into one and two. You choose which pile to take.",
  },
  coinToss: {
    name: "Coin Toss",
    kind: "Wild",
    rarity: "common",
    text: "Heads adds two 4s. Tails costs your lowest die.",
  },
  backstep: {
    name: "Backstep",
    kind: "Curse",
    rarity: "rare",
    text: "Their first move next turn goes backwards if possible. Bar entry comes first.",
  },
  flipBones: {
    name: "Flip the Bones",
    kind: "Dice",
    rarity: "rare",
    text: "Flip your two lowest dice, or your last die. Opposite faces add to 7.",
  },
  mirror: {
    name: "Glass Mirror",
    kind: "Trap",
    rarity: "rare",
    text: "Reflect the next hex back at its caster.",
  },
  counterpunch: {
    name: "Counterpunch",
    kind: "Trap",
    rarity: "epic",
    text: "If they hit with dice left to play, send the hitter to the bar too.",
  },
  runaway: {
    name: "Runaway",
    kind: "Curse",
    rarity: "uncommon",
    text: "Mark an enemy. Next turn it must keep moving while it can. They choose the dice.",
  },
  bribe: {
    name: "Bribe",
    kind: "Tactic",
    rarity: "rare",
    text: "Copy a die to move an enemy forward. Keep the die. No hit, entry or bearing off.",
  },
  daredevil: {
    name: "Daredevil",
    kind: "Wild",
    rarity: "legendary",
    text: "End turn. Mark a threatened blot outside home. If unmoved next turn, bear it off.",
  },
} as const satisfies Record<string, CardDefinition>;

export type CardId = keyof typeof CARDS;

export const CARD_IDS = Object.keys(CARDS) as CardId[];

export function isCardId(value: unknown): value is CardId {
  return typeof value === "string" && Object.hasOwn(CARDS, value);
}

/** How many copies of a card a deck holds, set by its rarity. */
export function copiesOf(card: CardId): number {
  return RARITIES[CARDS[card].rarity].copies;
}

/** The deck every player starts with: each card as many times as its rarity allows. */
export function starterDeck(): CardId[] {
  return CARD_IDS.flatMap((id) => Array.from({ length: copiesOf(id) }, () => id));
}

/** Curses: cast on the opponent, they bite when that player next rolls. */
export type HexId = "leadWeight" | "backstep" | "runaway";
/** Older games may still have a face-up mirror on the table. */
export type WardId = "horseshoe" | "mirror";
/** Traps: set face down, they spring on something the opponent does. */
export type TrapId = "looseBoard" | "counterpunch" | "mirror";

export function isHex(card: CardId): card is HexId {
  return CARDS[card].kind === "Curse";
}

export function isTrap(card: CardId): card is TrapId {
  return CARDS[card].kind === "Trap";
}

/** How many traps a player may have set at once. */
export const TRAP_LIMIT = 2;
