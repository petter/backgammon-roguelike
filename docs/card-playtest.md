# Card playtest

The deck holds [20 cards](../README.md#cards), 56 to a player. Fifteen are the original
cards, playing by their original rules. Tandem, Bribe, Runaway, Daredevil and The Cut
replaced Sage Smoke, Curse Eater, Cracked Dice, Shackles of Greed and Keen Eye. A normal
offer gives three different options.

## One game with the new cards

The neutral bots finished seed `7000` in 68 turns. Black won. The trace uses
zero-based point indices. The examples below use White's point numbers, 1–24.

- **Turn 5**. White rolled 3 and 5, then drew a second 5 with Lucky Charm. The pair
  became doubles: a 3 and four 5s.
- **Turn 6**. Black hit a White blot on 5. White's Counterpunch sent the hitter to
  the bar as well.
- **Turns 7–8**. White came in, ran to 15 and bet Daredevil on that lone checker.
  Black hit it from 12 with a 3, spoiling the bet, then spent the leftover 1 on
  Tandem to walk a pair from 22 to 23.
- **Turn 12**. Under The Cut, Black set Lead Weight apart from Runaway and Second
  Wind. White took the pair. Black rolled double 3s into White's Loose Board and
  kept three of them. Black then cast Lead Weight at White's Glass Mirror, which
  threw it back, and Black's own Iron Horseshoe blocked the rebound.
- **Turns 30–31**. Black cut a 4 into two 2s with Chisel, took two Quiet Steps and
  bet on the blot left on 5. White answered with Quake and sent it to the bar.
- **Turns 36–38**. Black marked a White checker on 14. A second Glass Mirror turned
  the Runaway onto Black's own rearmost checker, which had to run from 10 to 18
  two turns later.
- **Turn 45**. With a single 4 left, White took a Quiet Step, moved a pair from
  20 to 16 with Tandem, and stepped again.

## What makes each pick worth considering

| Card           | Decision                                                                                        |
| -------------- | ----------------------------------------------------------------------------------------------- |
| Second Wind    | Keep a useful move first, or reroll two dice for another chance at doubles.                     |
| Chisel         | Cut a 6 into two 3s to make a point. Spending the high die first lets you cut a smaller one.    |
| Lead Weight    | One pip off their best die can break an exact hit, entry or bear-off.                           |
| Iron Horseshoe | Stand it early and they hold their hexes back. Keep it and it takes up a hand slot.             |
| Tandem         | Turn an anchor into a new point with one die. Check what you leave open behind it.              |
| Quiet Step     | One free pip. Cover a blot beside the back checker, or step it clear of a direct shot.          |
| Loose Board    | Set it early, while there are plenty of throws left. A second copy competes for hand space.     |
| Coin Toss      | Stake a blocked die, or risk an exact move when you need to catch up.                           |
| Bulwark        | Split a point to attack or use a lone checker to close an entry for a turn.                     |
| The Cut        | Stake a strong single against a pair that work well together. Both hands need room for two.     |
| Runaway        | Break up an opposing pair. Check whether the forced checker can hit you on the way through.     |
| Lucky Charm    | Play it while two different dice are left. Either can pair with the new die for doubles.        |
| Backstep       | Check which of your own blots a backward move could reach before casting.                       |
| Flip the Bones | Every die turns over. Spend a good high die first so that only the low one flips.               |
| Glass Mirror   | It stands in plain sight. They can bait it with a lesser hex or wait behind a Horseshoe.        |
| Counterpunch   | Any hit can cost the hitter a checker. Bulwark is the one way to hit through a suspected trap.  |
| Bribe          | Split a point for a hit or move a checker off a Daredevil bet. The opponent gets the distance.  |
| Quake          | It takes lone checkers only. Wait for a second blot in your home, or strike before one escapes. |
| Loaded Die     | Turn a dead low die into a 6, or pair it with a 6 already rolled for four of them.              |
| Daredevil      | Risk a threatened runner to skip the rest of its journey. A hit or Bribe cancels the payout.    |

## Experiments

- One pass rewrote the fifteen original cards as well: Lucky Charm matching only the
  last die, Counterpunch letting a last-die hit through, Loose Board leaving two moves
  and a 1, Quake hitting stacks, Lead Weight stealing half a die, a face-down Glass
  Mirror, and others. It was played and then undone. Those cards are back to their
  original rules and rarities.
- A version of Bribe spent the die used to move the enemy. Copying it instead
  lets players split a point and still hit with the same die.
- Runaway can give the opponent a free hit if the caster marks the wrong
  checker. A second pilot waited until the end of the turn to target a pair
  nearer the opponent's home. Forcing this draft still underperformed.

## Replaying the balance checks

Use Node 24 from the project root. The first two commands reproduce the main
sample. The last one logs every decision and event of the example game.

```sh
node scripts/playtest.ts 2000 - 7000
node scripts/playtest.ts 2000 all 7000
PLAYTEST_TRACE=1 node scripts/playtest.ts 1 - 7000
```

Each seat sees only its own player view and plays through the production rules.
The bots score legal moves and vary how much they value hits versus making points.
Ordinary picks are random. In a focused run, one seat always picks the named card
when offered and the other passes it. The drafting seat alternates with the seed.
During The Cut both bots value the piles for their own position. All three cards
count as taken. Turn counts exclude the two changes of control during The Cut.

The 2,000 neutral games averaged 77.7 turns and 27.0 hits. The opener won 51.6%.
No ordinary offer repeated a name. The single card won 3,339 of 9,215 pile
choices (36.2%). Daredevil paid out 963 times in 2,276 bets (42.3%). Runaway
narrowed the legal choices on 7,088 moves.

| Card      | Played / taken in neutral games | Win rate when always drafted |
| --------- | ------------------------------: | ---------------------------: |
| Tandem    |                           84.1% |                        52.1% |
| Bribe     |                           72.7% |                        51.8% |
| Runaway   |                           99.9% |                        47.5% |
| The Cut   |                           99.5% |                        51.6% |
| Daredevil |                           75.8% |                        52.1% |

The focused runs covered 2,000 games per card, 40,000 total. Among the original
cards, Lucky Charm (58.2%) and Counterpunch (57.7%) led. Lead Weight (41.2%),
Quiet Step (42.6%), Iron Horseshoe (43.2%) and Coin Toss (45.0%) trailed. The
other nine fell between 48% and 54%. Forcing a draft measures the opportunity cost of passing other cards
and carrying extra copies, as well as the value of playing a card. Players who
draft situationally may see different results.

Runaway is the first of the new cards to watch in human games. The alternate pilot
won 48.6% on the same seeds. The original pilot won 47.3% on a second set of seeds.
Check whether players use it to separate a pair in contact, or find it helps
the opponent too often. In the other direction, watch whether repeated Cuts
give the chooser too many cards.

```sh
PLAYTEST_RUNNER=expose node scripts/playtest.ts 2000 runaway 7000
node scripts/playtest.ts 2000 runaway 12000
```

## Playing through the interface

The phone test uses the production build, local play and the Chrome installation
used by the performance tests. It exercises all five cards through the HUD,
including canceling a target, confirming a wager and passing the draft back
and forth. It blocks external requests, including analytics.

```sh
pnpm build
PERF_SCALE=1 node scripts/playtest-ui.ts
```

To try the same openings by hand, start a local game with `?seed=4` for Tandem,
`?seed=3` for Bribe or Runaway, `?seed=68` for Daredevil, or `?seed=0` for The Cut.
On seed 68, move Black's two back checkers separately with the 6 and the 2.
Both are then eligible bets.
