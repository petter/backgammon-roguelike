# Card playtest

Keep the [20 cards](../README.md#cards) in a 54-card deck. A normal offer gives
three different options, and the right pick should depend on the board. In particular,
a player on the bar needs a way back in, a player with a lead needs reasons to take
risks, and a player facing a trap should have a way to play around it.

## One game from White's seat

These turns came from a complete local game against the test bot, starting at seed
`13`. Points use White's numbering. The seed fixes the initial deal, and the choices
made during play affect later draws and rolls.

- **On turn 8**, White had two checkers on 24 and rolled 4–6. One 6 got the first
  checker to 18. Curse Eater lifted Black's Shackles of Greed for a second 6,
  letting the other checker join it. Black then rolled double sixes, which
  would have broken the Shackles anyway.
- **On turn 14**, Keen Eye offered Loose Board, Backstep, Coin Toss and Quiet Step.
  White took Backstep and Quiet Step, ran two checkers from 18 to 12, then left
  one exposed on 13. Black used the forced backward move to hit that checker.
  Both the 5 and 6 were blocked on re-entry. Iron Horseshoe entered on 21 for
  free, leaving the 6 to hit on 1 and the 5 to cover the vacated point.
- **On turn 32**, White picked Lead Weight and Curse Eater together. Black's
  hidden Glass Mirror reflected Lead Weight, so White used Curse Eater to clear
  it before the next roll. The 2 and 5 were both blocked. Loaded Die turned
  the 2 into a 1 to enter and a 6 to run. The 5 landed on 13, exactly eight
  points from an ally on 5. Quiet Step brought the runner home next turn.

## What makes each pick worth considering

| Card              | Decision                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| Second Wind       | Keep a useful move first, or reroll two dice for another chance at doubles.                        |
| Chisel            | Cut a 5 into two 3s to make a point. Spending the 5 first lets you cut a smaller die instead.      |
| Lead Weight       | A stolen 3 can open a route next turn. Both players see it coming.                                 |
| Sage Smoke        | Save it to clear a curse or spend it on an exact landing.                                          |
| Quiet Step        | Move a checker into range first. A pair of runners can then escape together.                       |
| Loose Board       | Set it early, while there are plenty of throws left. A second copy competes for hand space.        |
| Coin Toss         | Stake a blocked die, or risk an exact move when you need to catch up.                              |
| Bulwark           | Split a point to attack or use a lone checker to close an entry for a turn.                        |
| Iron Horseshoe    | Keep it for a rescue or commit it to hex defense now.                                              |
| Keen Eye          | Make room for a pair of cards that work together. Two picks can also feed Shackles.                |
| Cracked Dice      | Use it against a runner. Low dice can still help an opponent bearing off.                          |
| Lucky Charm       | Spend the smaller die first to leave a bigger payout, even if that means passing up a hit.         |
| Backstep          | Check which of your own blots a backward move could reach before casting.                          |
| Flip the Bones    | Spend a good high die first to flip just the low one.                                              |
| Glass Mirror      | Bait a possible reflection with a lesser hex or stand a Horseshoe first.                           |
| Curse Eater       | Give up a lasting advantage like Shackles when a guaranteed 6 matters more.                        |
| Quake             | Crack an anchor, then hit the exposed checker with a die. Wait too long and the target may escape. |
| Counterpunch      | The attacker can save a hit for last. That can cost them a better sequence.                        |
| Loaded Die        | Use the 1 to enter or cover a blot and the 6 to run. Their order matters.                          |
| Shackles of Greed | Punish a full hand. The opponent can spend cards, pursue a hit, or gamble on doubles.              |

## Experiments

- Letting Lucky Charm match any die rewarded playing it immediately. Restricting
  the match to the last die lets a player decide which face to save.
- An unconditional Counterpunch made even a well-planned hit feel arbitrary.
  A last-die hit now slips through, leaving the trap in place.
- Stealing a whole die from doubles gave Loose Board too much of a swing.
  Two original moves plus a 1 still give the other player a turn to work with.
- A version of Curse Eater paid a bonus die for clearing your own hexes.
  Having to free the opponent to earn the 6 created a harder choice.
- In one version a matching pair under Cracked Dice collapsed to a single move.
  Keeping both low dice leaves the victim more options, especially on the bar.

## Replaying the balance checks

Run with Node 24 from the project root. The first command plays 3,000 games with
random picks. The second plays 3,000 per card. Use a comma-separated list of IDs
for a shorter run.

```sh
node scripts/playtest.ts 3000 - 30000
node scripts/playtest.ts 3000 all 30000
node scripts/playtest.ts 100 keenEye,horseshoe,curseEater 13
```

Each game uses the production rules and each seat's private view. The bots use
timing rules for cards and score legal checker moves. Some games put more weight
on hits and others on making points. In the focused runs, one seat always takes
the named card when offered and the other passes it. The seats alternate with
the seed. All remaining picks are random.

The 3,000 random-draft games finished in 66.7 turns on average. The opening
player won 50.2%. No offer repeated a name. Across the 20 focused runs the
drafting seat won 46.0% to 55.3% of games. This measures the cost or benefit of
a draft policy, including extra copies that can clog a hand. It cannot isolate
the effect of playing one copy.

**Watch in human games** whether Lucky Charm is an automatic pick, whether
players save a hit for their last die against a hidden trap, and whether Quake
is worth carrying after contact breaks. The random drafters used only 71% of
the Quakes they took. The bot sees neither the opponent's hand nor their trap
identities, and it cannot judge how frustrating a lost turn feels.
