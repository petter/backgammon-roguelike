# Card playtest

The deck holds [20 cards](../README.md#cards), 56 to a player. Sixteen are original
cards, playing by their original rules. Tandem, Bribe, Runaway and The Cut replaced
Sage Smoke, Curse Eater, Cracked Dice and Keen Eye. A normal offer gives three
different options.

## One game with the new cards

The neutral bots finished seed `7000` in 50 turns. Black won. The trace uses
zero-based point indices. The examples below use White's point numbers, 1–24.

- **Turns 2–3**. Black stood an Iron Horseshoe. White's Shackles of Greed ran
  into it a turn later and was blocked.
- **Turn 5**. White rolled 3 and 5, then drew a second 5 with Lucky Charm. The pair
  became doubles: a 3 and four 5s.
- **Turn 6**. Black hit a White blot on 5. White's Counterpunch sent the hitter to
  the bar as well.
- **Turn 8**. Black hit a White runner on 15, then spent the leftover 1 on Tandem
  to walk a pair from 22 to 23.
- **Turn 12**. Under The Cut, Black set Lead Weight apart from Runaway and Second
  Wind. White took the pair. Black rolled double 3s into White's Loose Board and
  kept three of them. Black then cast Lead Weight at White's Glass Mirror, which
  threw it back onto Black.
- **Turns 13–14**. White marked a Black checker on 5 with the Runaway from that
  pair. Black rolled 5 and 4, and the rebounded Lead Weight turned the 5 into a
  second 4. Lowered dice never make doubles.
- **Turn 24**. Black copied a 3 with Bribe to push one of White's two checkers on 4
  down to 1, then hit the one left behind with a 2.
- **Turn 27**. White cut a 4 into two 2s with Chisel and played Tandem twice,
  walking a pair from 9 to 7 to 5.
- **Turns 35–37**. White cast Backstep at Black's Glass Mirror. It came back, and
  White's next roll, double 6s, had to start with a backward move.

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
| Bribe          | Split a point and hit the checker left behind. The opponent gets the distance.                  |
| Quake          | It takes lone checkers only. Wait for a second blot in your home, or strike before one escapes. |
| Loaded Die     | Turn a dead low die into a 6, or pair it with a 6 already rolled for four of them.              |
| Shackles       | It costs them a pip every roll, so they will take a poor hit to break it. Leave no easy blot.   |

## Experiments

- One pass rewrote the fifteen original cards as well: Lucky Charm matching only the
  last die, Counterpunch letting a last-die hit through, Loose Board leaving two moves
  and a 1, Quake hitting stacks, Lead Weight stealing half a die, a face-down Glass
  Mirror, and others. It was played and then undone. Those cards are back to their
  original rules and rarities.
- Daredevil, a bet that an exposed checker would survive a turn and bear off, was
  built and played, then dropped. Shackles of Greed took its place back.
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

The 2,000 neutral games averaged 81.3 turns and 28.8 hits. The opener won 53.0%.
No ordinary offer repeated a name. The single card won 3,701 of 9,621 pile
choices (38.5%). Shackles of Greed was played 3,266 times, bit 3,962 rolls and was
broken 1,933 times. Runaway narrowed the legal choices on 7,730 moves.

| Card    | Played / taken in neutral games | Win rate when always drafted |
| ------- | ------------------------------: | ---------------------------: |
| Tandem  |                           84.4% |                        52.0% |
| Bribe   |                           71.0% |                        51.5% |
| Runaway |                           99.9% |                        46.7% |
| The Cut |                           99.6% |                        53.6% |

The focused runs covered 2,000 games per card, 40,000 total. Among the original
cards, Lucky Charm (60.0%) and Counterpunch (58.4%) led. Lead Weight (41.6%),
Iron Horseshoe (44.0%), Quiet Step (44.3%) and Coin Toss (44.4%) trailed. The
other ten fell between 47% and 53%, Shackles of Greed at 48.0%. Forcing a draft measures the opportunity cost of passing other cards
and carrying extra copies, as well as the value of playing a card. Players who
draft situationally may see different results.

Runaway is the first of the new cards to watch in human games. The alternate pilot
won 47.5% on the same seeds. The original pilot won 47.4% on a second set of seeds.
Check whether players use it to separate a pair in contact, or find it helps
the opponent too often. In the other direction, watch whether repeated Cuts
give the chooser too many cards.

```sh
PLAYTEST_RUNNER=expose node scripts/playtest.ts 2000 runaway 7000
node scripts/playtest.ts 2000 runaway 12000
```

## Playing through the interface

The phone test uses the production build, local play and the Chrome installation
used by the performance tests. It exercises the four new cards through the HUD,
including canceling a target and passing the draft back and forth. It blocks
external requests, including analytics.

```sh
pnpm build
PERF_SCALE=1 node scripts/playtest-ui.ts
```

To try the same openings by hand, start a local game with `?seed=4` for Tandem,
`?seed=3` for Bribe or Runaway, or `?seed=0` for The Cut.
