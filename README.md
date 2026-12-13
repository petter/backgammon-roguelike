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

1. Pick one of three different cards. Keen Eye lets you pick two from four once both fit.
   With five in hand, skip the pick.
2. Roll. The dice roll automatically unless you can lift a hex first. In that case, decide
   whether to use a ward and press Roll if a choice remains.
3. Move checkers and play cards from your hand, in any order.
4. End the turn once no checker move is left.

A roll must be played so as to use as many dice as possible. If only one die can be played,
it must be the higher one when either could be. Checkers that would waste a die are not
offered as moves; clicking one says why.

On a touch screen, the first tap on a hand card raises it so it can be read, and the second
plays it. Tap anywhere else to put it back.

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

Each player has a shuffled 54-card deck. Each common has four copies, each uncommon three,
each rare two, and each epic or legendary one. Every offer has different names. Extra copies
go back on top in draw order. Unchosen cards go to the discard pile, which reshuffles
when the deck runs out. See the [playtest notes](docs/card-playtest.md) for examples and
how to replay the balance tests.

| Card              | Kind   | Rarity    | Effect                                                                           |
| ----------------- | ------ | --------- | -------------------------------------------------------------------------------- |
| Second Wind       | Dice   | Common    | Reroll all dice left. Reroll exactly two for a chance at doubles.                |
| Chisel            | Dice   | Common    | Add 1 to your highest die, then split it as evenly as possible.                  |
| Lead Weight       | Curse  | Common    | Steal half their high die next roll, rounded down. Gain it as a die on yours.    |
| Sage Smoke        | Ward   | Common    | Lift one hex, even before rolling. If clear, gain a die showing 2.               |
| Quiet Step        | Tactic | Common    | Move your back checker up to 8 for free. Land on the furthest ally in reach.     |
| Loose Board       | Trap   | Common    | Their next doubles play twice plus a 1, instead of four times.                   |
| Coin Toss         | Wild   | Common    | Heads adds two 4s. Tails costs your lowest die.                                  |
| Bulwark           | Tactic | Uncommon  | Protect your checkers from every hit until your next turn.                       |
| Iron Horseshoe    | Ward   | Uncommon  | On the bar, enter free as far as you can without hitting. Otherwise block a hex. |
| Keen Eye          | Tempo  | Uncommon  | Next time you have room, pick two cards from four.                               |
| Cracked Dice      | Curse  | Uncommon  | Next roll they throw four dice and keep the two lowest. No doubles.              |
| Lucky Charm       | Dice   | Rare      | Roll an extra die. With just one die left, a match makes doubles.                |
| Backstep          | Curse  | Rare      | Their first move next turn goes backwards if possible. Bar entry comes first.    |
| Flip the Bones    | Dice   | Rare      | Flip your two lowest dice, or your last die. Opposite faces add to 7.            |
| Glass Mirror      | Trap   | Rare      | Reflect the next hex back at its caster.                                         |
| Curse Eater       | Ward   | Rare      | Lift all your hexes. If clear, lift their oldest hex to gain a 6.                |
| Quake             | Tactic | Epic      | Hit one checker on each enemy point in your home, even on stacks.                |
| Counterpunch      | Trap   | Epic      | If they hit with dice left to play, send the hitter to the bar too.              |
| Loaded Die        | Dice   | Legendary | Replace your lowest die with a 6 and a 1. No doubles.                            |
| Shackles of Greed | Curse  | Legendary | Until they hit or roll doubles, their high die loses 1 per card held, down to 1. |

**Doubles** give four moves on a natural pair, a pair rolled by Second Wind with exactly
two dice, or a Lucky Charm that matches the only remaining die. Fixed dice, split dice,
flips and dice kept under Cracked Dice never create doubles.

**Hexes** resolve on the target's roll. Cracked Dice changes the throw first. Shackles
counts the target's hand at roll time and reduces one high die, then Lead Weight takes
half of the new highest die, rounded down. Banked dice arrive last. A hit by the shackled
player or a rolled double breaks Shackles, even if Loose Board spoils the double.

**Wards** can lift hexes before rolling. An active Backstep counts first for Sage Smoke.
When you have no hex, the alternative effects of Sage Smoke and Curse Eater become
available after rolling. Iron Horseshoe stays face up when used to block a hex.

**Traps** stay face down until triggered. You can set two different traps. Glass Mirror
reflects a hex before Iron Horseshoe can block it. Only the caster's Horseshoe stops a
rebound. Counterpunch waits through a last-die hit, a shielded attacker or a hit that
would leave both sides permanently stuck on the bar.

You see the size of your opponent's hand and the backs of their traps. Click a card at
either edge of the board to read what it does. Only the owner can inspect a hidden trap.
An unplayable card stays in your hand and tells you why.

Card stock uses HTML, CSS and inline SVG (`src/ui/card.ts`, `src/ui/cardArt.ts`,
`src/ui/cardArtTavern.ts` and `src/style.css`). Higher rarities add a pinstripe, silver
edging, violet foil and gold leaf.

## Layout

- `src/core`: rules, cards, seeded RNG, per-player views. No rendering or network imports.
- `src/server`: rooms, lobby API and socket handling, behind a `GameStore` interface (memory
  or Redis). `vercel.ts` is the production entry point; `devPlugin.ts` the local one.
- `src/net`: wire protocol and the client's session (local or remote).
- `src/render`: Three.js scene, board, checkers, effects. Plays back core events.
- `src/app`, `src/ui`: game controller and DOM overlay.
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
