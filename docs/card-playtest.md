# Card playtest

Keep the [20 cards](../README.md#cards) in a 54-card deck. A normal offer gives
three different options, and the right pick should depend on the board. In particular,
a player on the bar needs a way back in, a player with a lead needs reasons to take
risks, and a player facing a trap should have a way to play around it.

## One game with the new cards

The neutral bots finished seed `7000` in 49 turns. White won. The trace uses
zero-based point indices. The examples below use White's point numbers, 1–24.

- **Turns 10 and 12**. Black set Bribe apart from Loose Board and The Cut.
  White took the pair, played The Cut again, and this time took Loaded Die
  alone over Glass Mirror and Second Wind.
- **Turn 16**. Loose Board left Black with 2, 2, 1. Black copied the 1 with
  Bribe, moving one White checker from 14 to 13. Black then played Bulwark,
  hit the remaining checker on 14 from 12, and still had a 2 and a 1 to reroll.
- **Turns 17–19**. White bet on the lone checker on 21. Black rolled double
  ones and ran from 15 to 19. White's bet paid out before the next pick.
- **Turns 20–21**. Black marked a White checker on 11. White rolled 6 and 5
  and chose the 5 to run to 6. The marked checker could no longer use the 6.
  White was free to move the other checker from 11 to 5.
- **Turns 34–35**. Black bet on a blot on 4. White picked Quake and sent
  it to the bar, then used Tandem to move a pair from 9 to 5 with the 4.
  Bringing both home let White bear off with the remaining 3.

## What makes each pick worth considering

| Card           | Decision                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------- |
| Second Wind    | Keep a useful move first, or reroll two dice for another chance at doubles.                        |
| Chisel         | Cut a 5 into two 3s to make a point. Spending the 5 first lets you cut a smaller die instead.      |
| Lead Weight    | A stolen 3 can open a route next turn. Both players see it coming.                                 |
| Tandem         | Turn an anchor into a new point with one die. Check what you leave open behind it.                 |
| Quiet Step     | Move a checker into range first. A pair of runners can then escape together.                       |
| Loose Board    | Set it early, while there are plenty of throws left. A second copy competes for hand space.        |
| Coin Toss      | Stake a blocked die, or risk an exact move when you need to catch up.                              |
| Bulwark        | Split a point to attack or use a lone checker to close an entry for a turn.                        |
| Iron Horseshoe | Keep it for a rescue or commit it to hex defense now.                                              |
| The Cut        | Stake a strong single against a pair that work well together. Both hands need room for two.        |
| Runaway        | Break up an opposing pair. Check whether the forced checker can hit you on the way through.        |
| Lucky Charm    | Spend the smaller die first to leave a bigger payout, even if that means passing up a hit.         |
| Backstep       | Check which of your own blots a backward move could reach before casting.                          |
| Flip the Bones | Spend a good high die first to flip just the low one.                                              |
| Glass Mirror   | Bait a possible reflection with a lesser hex or stand a Horseshoe first.                           |
| Bribe          | Split a point for a hit or move a checker off a Daredevil bet. The opponent gets the distance.     |
| Quake          | Crack an anchor, then hit the exposed checker with a die. Wait too long and the target may escape. |
| Counterpunch   | The attacker can save a hit for last. That can cost them a better sequence.                        |
| Loaded Die     | Use the 1 to enter or cover a blot and the 6 to run. Their order matters.                          |
| Daredevil      | Risk a threatened runner to skip the rest of its journey. A hit or Bribe cancels the payout.       |

## Experiments

- Letting Lucky Charm match any die rewarded playing it immediately. Restricting
  the match to the last die lets a player decide which face to save.
- An unconditional Counterpunch made even a well-planned hit feel arbitrary.
  A last-die hit now slips through, leaving the trap in place.
- Stealing a whole die from doubles gave Loose Board too much of a swing.
  Two original moves plus a 1 still give the other player a turn to work with.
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

The 2,000 neutral games averaged 66.4 turns and 22.7 hits. The opener won 52.6%.
No ordinary offer repeated a name. The single card won 2,948 of 8,163 pile
choices (36.1%). Daredevil paid out 805 times in 1,899 bets (42.4%). Runaway
narrowed the legal choices on 8,995 moves.

| Card      | Played / taken in neutral games | Win rate when always drafted |
| --------- | ------------------------------: | ---------------------------: |
| Tandem    |                           83.6% |                        46.3% |
| Bribe     |                           73.0% |                        49.6% |
| Runaway   |                           99.9% |                        45.3% |
| The Cut   |                           99.6% |                        53.5% |
| Daredevil |                           71.9% |                        53.2% |

The focused runs covered 2,000 games per card, 40,000 total. Lucky Charm led
at 54.3%. Forcing a draft measures the opportunity cost of passing other cards
and carrying extra copies, as well as the value of playing a card. Players who
draft situationally may see different results.

Runaway is the first card to watch in human games. The alternate pilot won
44.3% on the same seeds. The original pilot won 47.4% on a second set of seeds.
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
