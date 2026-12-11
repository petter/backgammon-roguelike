# Performance

What the game costs a phone, how that is measured, and the rules that keep it low. The
decisions behind this are in [ADR 0003](adr/0003-frame-loop-on-demand.md).

## Measuring

```sh
pnpm perf                                          # build, play it through 3 times, print a table
pnpm perf --compare perf/results/after.json        # the same, set beside earlier results
pnpm perf --label mine --out perf/results/mine.json
pnpm perf:check                                    # one run; fails if a budget is broken (CI runs this)
node perf/run.ts --show perf/results/after.json --compare perf/results/before.json   # no measuring
```

It needs Google Chrome installed. `perf/run.ts` serves the built game, opens it in
headless Chrome as a phone held upright (390x844 at 3x, main thread slowed 4x) and plays
the same local game every time (`?seed=7`), measuring six stretches of it:

| scenario | what is on screen                                        |
| -------- | -------------------------------------------------------- |
| `menu`   | the start screen, nobody touching it                     |
| `pick`   | a card offer over a still board                          |
| `roll`   | taking a card, then the throw of the dice                |
| `turn`   | your move: dice down, movable checkers glowing           |
| `move`   | picking up a checker and moving it                       |
| `rest`   | a still board: out of moves, or waiting for the opponent |

Nothing in the game helps with this. A script injected before the game loads
(`perf/probe.ts`) wraps the browser's own frame and drawing functions and counts their
use, so any commit can be measured as it stands: check it out, `pnpm perf`.

### What the columns mean

- **wake-ups/s**: frames the page ran code for, whether or not it drew.
- **3D frames/s**, **shadow passes/s**: frames in which the scene, and the shadow map, were drawn.
- **draw calls/s**, **k triangles/s**, **Mpx/s**: how much the GPU was asked to do.
- **GPU busy %**: time the GPU spent drawing the scene, by its own timer
  (`EXT_disjoint_timer_query_webgl2`). The closest thing here to battery use; zero where
  the browser has no such timer, as in CI.
- **main thread %**: share of the time the slowed main thread was busy.
- **garbage kB/s**: JavaScript memory allocated, sampled by the heap profiler.
- **frame gap p95 ms**: how evenly frames came while animating. 16.7 is a steady 60.
- **longest task ms**: the longest single hold-up of the main thread.

`PERF_GRAPHICS=software pnpm perf:check` draws in software, as CI does on a runner
without a GPU, where a frame takes a good part of a second; CI also sets `PERF_SCALE=1`
to draw fewer pixels. The script waits for each state to come to rest instead of
trusting the clock, so it holds there too.

Counts of work (frames, draw calls, triangles) come out the same on any machine. Timings
do not: compare them only between runs on the same machine, close together.

### Budgets

`perf/budgets.ts` holds the most each scenario may cost, in counts of work only, so the
check means the same in CI as on a laptop. The three still scenarios may draw nothing at
all. Tighten a budget when the game gets cheaper; raise one only on purpose.

## Where it stands

Before and after the frame loop was changed to draw on demand, measured back to back on
one machine (Apple M5, Chrome 158; `perf/results/before.json` and `after.json`):

| scenario          | 3D frames/s | GPU busy %  | main thread % | garbage kB/s |
| ----------------- | ----------- | ----------- | ------------- | ------------ |
| `menu`            | 60 → 0      | 25.5 → 0    | 5.7 → 0       | 3196 → 1     |
| `pick`            | 60 → 0      | 21.6 → 0    | 7.6 → 0       | 4055 → 0     |
| `roll`            | 60 → 42     | 22.9 → 16.2 | 11.0 → 9.7    | 6002 → 4257  |
| `turn`            | 60 → 30     | 24.0 → 11.1 | 7.5 → 4.4     | 4111 → 1290  |
| `move`            | 60 → 36     | 23.5 → 11.9 | 8.7 → 8.0     | 5033 → 2464  |
| `rest`            | 60 → 0      | 21.1 → 0    | 6.5 → 0.1     | 4015 → 0     |
| whole playthrough | 60 → 15     | 23.1 → 5.6  | 7.6 → 3.0     | 4280 → 1115  |

The board looks the same: in the still scenarios its pixels are identical before and
after.

What a drawn frame costs is unchanged, about 3.5 ms of this GPU. Nearly all of it is
shading pixels, so the levers left are these, each a change to how the game looks:

- Capping the canvas at 1.5x instead of 2x device pixels roughly halves every frame.
- Pulsing hints at 20 frames a second instead of 30 (`GLOW_GAP` in `frame.hot.ts`).
- Drawing only the part of the canvas a pulsing hint covers.

The garbage that is left while animating is made inside three.js, per object drawn.

## Rules for code that runs every frame

1. **Say when the picture changes.** Call `redraw()` when something solid moved or
   appeared, `glow()` when only light on the board changed. Both are in
   `render/frame.hot.ts`. Forgetting leaves a stale picture; asking twice costs nothing.
2. **Animate the scene through `render/motion.ts`**: `move`/`moves` for solid things,
   `shine`/`shines` for light. They ask for a frame on every step. Lint refuses GSAP
   imported anywhere else in `render/`.
3. **Put per-frame code in a `*.hot.ts` file.** Lint (`hot/no-allocation`) then refuses
   anything in its functions that makes garbage, and (`hot/only-hot-imports`) refuses
   imports of code that is not held to the same rule. Make what you need once at the top
   of the module, or take it as an argument.
4. **Stop what is not seen.** An endless animation is paused while its subject is hidden,
   as the hint pulse is in `render/board.ts`; a mesh that is not lit is not `visible`.
5. **Measure.** `pnpm perf --compare perf/results/after.json` before and after a change to
   anything that draws.
