# Backgammon Rogue-like

Backgammon with cards, played against a friend or a stranger. Three.js + TypeScript + Vite.

Play it at <https://backgammon.pmoen.me/>.

- [ADR 0001](docs/adr/0001-engine-and-stack.md): engine and stack
- [ADR 0002](docs/adr/0002-multiplayer-architecture.md): multiplayer architecture
- [ADR 0003](docs/adr/0003-frame-loop-on-demand.md): draw on demand, hot files
- [Design notes](docs/design.md): how screens should look and behave, and how to check them
- [Performance](docs/performance.md): what the game costs a phone, how to measure it, and the rules for code that runs every frame

## Commands

- `pnpm dev`: the whole game, server included, with hot reload
- `pnpm dev --host`: same, reachable from other devices on your network
- `pnpm gate`: lint, format check, typecheck, tests, build
- `pnpm fix`: apply oxlint fixes, then format with oxfmt
- `pnpm perf`: play a scripted game on an emulated phone and report what each state costs
- `pnpm perf:check`: the same once, failing if a state does more work than its budget

A pre-commit hook (installed by `pnpm install`) runs `oxlint --fix` and `oxfmt` on staged
files. Lint rules live in `.oxlintrc.json`; type-aware rules run via `oxlint-tsgolint`.
CI (`.github/workflows/ci.yml`) runs the same checks on every PR and push to `main`, with
a Redis service so the Redis store tests run too, and `pnpm perf:check` beside them.

## Playing locally

Run `pnpm dev` and open the printed URL. Start a game in one tab, then open a second tab and
enter the code (or paste the invite link). Each tab is its own player with its own hidden hand.

"Play both sides on this device" runs a hot-seat game with no server. Append `?seed=123` to
replay the same shuffles and dice.

Keys: `Space` rolls, `E` ends the turn, `M` turns sound on or off (remembered per browser). In development, `D` drops the connection to exercise
reconnecting. Rooms live in memory and are lost when the dev server restarts.

## Playing a stranger

"Play online" on the start screen looks for anyone else who is looking. The first two
seekers are seated together at once, in a new room, with whoever waited longer as White.
There is no rating or region: it is first come, first served.

To try it locally, choose "Play online" in two tabs. A seeker who cancels, closes the tab,
or whose browser stops asking for about five seconds is never matched.

## How to play page

"How to play" under the start menu explains plain backgammon, what the cards add, and lists
every card grouped by kind. Its words live in `src/ui/lobby/rulesCopy.ts`; each card's line
is its own rules text from `src/core/cards.ts`, so a card change shows up there by itself.

## Sound

Every sound is synthesised at play time with Web Audio (`src/audio/`); there are no audio
files. `engine.ts` holds the context, master bus, room reverb and building blocks;
`sfx.ts` has one recipe per game moment. Dice knocks come from the dice simulation itself
(`DiceThrow.knocks`), so each clack lines up with a die striking something on screen.

## How a turn works

1. Pick one of three different cards. With five in hand, skip the pick.
2. The dice roll automatically once the draft is settled.
3. Move checkers and play cards from your hand, in any order.
4. End the turn once no checker move is left.

A roll must be played so as to use as many dice as possible. If only one die can be played,
it must be the higher one when either could be. Checkers that would waste a die are not
offered as moves; clicking one says why.

On a touch screen, the first tap on a hand card raises it so it can be read, and the second
plays it. Tap a glowing checker for a targeted card, then a lit destination for Tandem
or Bribe. Cancel or press Escape to put the card back.

Guides explain the goal as a game starts and bearing off once every checker is home. Any
press closes one; "Don't show guides again" turns them off for good (kept in
`localStorage`), and the How to play page turns them back on.

## Characters

Each player picks a character on the start screen. It is shown as a medallion next to their
name. Characters are cosmetic for now: they change nothing about the rules.

## Rematch

When a game ends, both players are offered a rematch. The new game starts once both have
asked, with the same seats and colours, freshly shuffled decks and a random first player.
The score of the match is kept and shown next to each name. In hot-seat play one press of
"Play again" is enough. "Leave game" goes back to the start screen.

## Dice

The dice are physical objects on the board. A roll throws them from the roller's edge; they
bounce off the felt, the rims, the checkers and each other. The server decides the result
before the throw: the client simulates the throw, then paints each die so that the face it
lands on shows the server's value. Cards that change the dice throw them again.

## Cards

Each player has a shuffled 56-card deck. Rarity sets how many copies it holds (common 4,
uncommon 3, rare 2, epic and legendary 1), so the strongest cards turn up least often. Every
offer has different names. Extra copies go back on top in draw order. Unchosen cards go to
the discard pile, which reshuffles when the deck runs out. See the
[playtest notes](docs/card-playtest.md) for examples and how to replay the balance tests.

| Card              | Kind   | Rarity    | Effect                                                                               |
| ----------------- | ------ | --------- | ------------------------------------------------------------------------------------ |
| Second Wind       | Dice   | Common    | Reroll your remaining dice                                                           |
| Chisel            | Dice   | Common    | Split your highest die into two that add up to it; never doubles                     |
| Lead Weight       | Curse  | Common    | Their next roll: the highest die drops by 1                                          |
| Iron Horseshoe    | Ward   | Common    | Blocks the next hex cast on you                                                      |
| Tandem            | Tactic | Common    | Spend one die to move a stack of exactly two forward onto an empty point.            |
| Quiet Step        | Tactic | Common    | Your rearmost checker steps 1 point forward, using no die and never hitting          |
| Loose Board       | Trap   | Common    | When they get doubles, one of the four dice is lost                                  |
| Coin Toss         | Wild   | Common    | Heads: an extra die. Tails: lose your lowest die                                     |
| Bulwark           | Tactic | Uncommon  | Your lone checkers cannot be hit until your next turn                                |
| The Cut           | Tempo  | Uncommon  | They split their next offer into one and two. You choose a pile first.               |
| Cold Feet         | Trap   | Uncommon  | Cancel their next cover from another point. They still spend the die.                |
| Lucky Charm       | Dice   | Rare      | Roll one extra die                                                                   |
| Backstep          | Curse  | Rare      | Next turn, their first checker move goes backwards if it can                         |
| Flip the Bones    | Dice   | Rare      | Turn each die over (1 for 6, 2 for 5, 3 for 4); never doubles                        |
| Glass Mirror      | Ward   | Rare      | The next hex cast on you rebounds onto the caster                                    |
| Counterpunch      | Trap   | Rare      | When they hit your checker, their hitter goes to the bar too                         |
| Bribe             | Tactic | Rare      | Copy a die to move an enemy forward. Keep the die. No hitting, entry or bearing off. |
| Quake             | Tactic | Epic      | Send every lone enemy checker in your home board to the bar                          |
| Loaded Die        | Dice   | Legendary | Your lowest remaining die becomes a 6                                                |
| Shackles of Greed | Curse  | Legendary | Their highest die drops by 1 every roll, until they hit you or roll doubles          |

**Doubles** play four times. That also holds when a card leaves you with exactly two
matching dice, except where the card says "never doubles".

**The Cut** waits for both hands to have room for two. The opponent sets one card
apart. Both piles become public, the caster takes one, and the opponent takes the rest
and rolls. The cards now belong to their recipients, including on the next reshuffle.

**Bribe** follows the opponent's direction of travel and can land on their own stack.
Both players must be off the bar. Bulwark prevents Bribe on the protected player's
checkers.

**Curses** (hexes) land on the opponent and bite when they next roll. All but Shackles
are spent then. Shackles break when the shackled player hits the caster, with a checker,
Quake or a sprung Counterpunch, or rolls natural doubles. Bribe is not a hit.

**Wards** answer hexes: Iron Horseshoe and Glass Mirror stand on the table in plain sight
and wait for the next one. A mirrored hex lands on its caster, where only a horseshoe can
stop it, because mirrors do not volley.

**Traps** are set face down: the opponent sees that one is set, never which, until it
springs. A player may have two set, of different kinds. Counterpunch holds against a
shielded attacker or when it would leave both players shut out on the bar for good.

**Cold Feet** springs when the opponent spends a die to cover one of their lone checkers
from another point. Both checkers stay put. The die is spent, along with Backstep if it
forced the attempt. The opponent can try again with another die. Bar entry, Quiet Step,
Bribe and Tandem leave the trap set. Bulwark protects against hits, so it cannot stop Cold Feet.

You see the size of your opponent's hand and the backs of their traps. Click a card at
either edge of the board to read what it does. Only the owner can inspect a hidden trap.

A card that would change nothing cannot be played: a second Bulwark while one is up, Quake
with no lone enemy checker in your home board or against a Bulwark, a dice card with no dice
to act on, a hex the opponent is already under. Trying one keeps it in your hand and tells
you why.

Cards are rendered pictures and card stock with the words set over them as text
(`src/ui/card.ts`, `src/ui/card.css`, `src/ui/cardStock.css`, `src/ui/cardArt.ts`). Rare is
edged in silver foil, Epic in holographic foil, and Legendary is stamped in gold. The Blender
scripts that draw them are in `art/`; `art/README.md` tells how to redraw one or add a card.

## Layout

- `src/core`: rules, cards, seeded RNG, per-player views. No rendering or network imports.
- `src/server`: rooms, lobby API and socket handling, behind a `GameStore` interface (memory
  or Redis). `vercel.ts` is the production entry point; `devPlugin.ts` the local one.
- `src/net`: wire protocol and the client's session (local or remote).
- `src/render`: Three.js scene, board, checkers, effects. Plays back core events.
- `src/app`, `src/ui`: game controller and DOM overlay.
- `art`: Blender scripts that draw the cards. Not part of the build.
- `tests`: Vitest.

## Deployment

Hosted on Vercel as one project, at <https://backgammon.pmoen.me/>; the older
`backgammon-roguelike.vercel.app` address redirects there. `pnpm build` produces the client in `dist` and bundles the
game server into `dist-server/vercel.js`, which `api/server.js` exposes as a single Vercel
Function. `vercel.json` routes every `/api/*` request to it and serves the app for `/g/*`.

- Rooms live in Redis (`REDIS_URL`, from a Redis integration on the Vercel project). Without
  it the server falls back to memory, which is only reliable while one instance is running.
- `GET /api/health` reports the store in use and the deployed commit.
- Vercel ends every connection when its function reaches its maximum duration (300 s, set in
  `vercel.json`). The client replaces its socket after 240 s, before that happens, and takes
  over the new one only once it has the current state, so play is not interrupted. Every
  command carries an id that the server acknowledges, and the old socket is kept until
  everything sent on it has been answered, so nothing in flight is lost. It also
  pings every 20 s to notice a dead connection, and shows a banner while it is reconnecting.
- `REDIS_URL=redis://localhost:6379 pnpm test` also runs the Redis store tests.
