# ADR 0003: Draw on demand, and keep hot code free of garbage

- Status: accepted
- Date: 2026-12-10

## Context

The game drained phone batteries. Measured on an emulated phone, the 3D scene was drawn
sixty times a second in every state, the shadow map with it, whether or not anything on
the board had changed: about 25 million triangles a second and a quarter of a laptop GPU
for a still board. A turn-based game is still most of the time.

## Decision

1. **The scene is drawn only when something asks.** `render/frame.hot.ts` owns the one
   `requestAnimationFrame` loop. Whatever changes the picture calls `redraw()` (something
   solid moved: draw everything, shadows too) or `glow()` (only light laid on the board
   changed: keep the shadow map, and draw at most thirty times a second). With nothing
   asked, no frame is requested and the page does not wake up.
2. **Animations of the scene go through `render/motion.ts`**, which asks for a frame on
   every step. Importing GSAP anywhere else in `render/` is a lint error, since an
   animation started that way would run unseen.
3. **Code that runs every frame lives in files named `*.hot.ts`**, and a lint rule
   (`lint/hot.ts`) forbids allocating inside their functions: no object or array
   literals, `new`, closures, spreads, built strings or iterators. A hot file may import
   values only from other hot files and from `three`. What hot code needs it makes once,
   at the top of its module, or is handed by its caller.
4. **Performance is measured, and the measurement is checked in.** `pnpm perf` plays a
   scripted game on an emulated phone and reports what each state cost. `pnpm perf:check`
   fails when a state does more work than its budget, and runs in CI.

The naming convention and the allocation lint are borrowed from
[@poteto's notes](https://x.com/poteto/status/2117043478140276847) on building a game
that holds 60 fps on a mid-range phone.

## Consequences

- A still board costs nothing: no frames, no wake-ups, no garbage.
- Changing the scene without saying so leaves a stale picture. Inside `render/` every
  function that changes what is drawn calls `redraw()` or `glow()` itself, so callers do
  not have to know; adding or removing a child of `stage.world` asks by itself.
- The shadow map is only as fresh as the last `redraw()`. Anything that casts a shadow
  must use `redraw()`/`move()`, never `glow()`/`shine()`.
- Hot files are stricter to write: loops by index, state passed in, strings picked from
  tables. A justified exception takes an `oxlint-disable-next-line hot/no-allocation`
  with the reason.
- See [performance.md](../performance.md) for how to measure and what the numbers mean.
