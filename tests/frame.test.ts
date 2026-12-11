import type { Camera, Scene, WebGLRenderer } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as FrameLoop from "../src/render/frame.hot.ts";

type Frames = typeof FrameLoop;

/** A display: frames happen only when it is told so, each at a time of its own. */
function display() {
  let waiting: FrameRequestCallback[] = [];
  let now = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    waiting.push(callback);
    return waiting.length;
  });
  return {
    /** Whether anything has asked to be woken for the next frame. */
    asked: () => waiting.length > 0,
    /** The next frame of a display that shows `rate` of them a second. */
    frame(rate = 60) {
      now += 1000 / rate;
      const callbacks = waiting;
      waiting = [];
      for (const callback of callbacks) callback(now);
    },
  };
}

/** A renderer that only notes each time it draws, and whether the shadows were drawn too. */
function recorder() {
  const drawn: Array<{ shadows: boolean }> = [];
  const shadowMap = { autoUpdate: true, needsUpdate: false };
  const renderer = {
    shadowMap,
    render() {
      drawn.push({ shadows: shadowMap.needsUpdate });
      shadowMap.needsUpdate = false;
    },
  };
  return { drawn, renderer: renderer as unknown as WebGLRenderer };
}

describe("the frame loop", () => {
  let frames: Frames;
  let screen: ReturnType<typeof display>;
  let stage: ReturnType<typeof recorder>;

  beforeEach(async () => {
    vi.resetModules();
    screen = display();
    stage = recorder();
    frames = await import("../src/render/frame.hot.ts");
    frames.stageFrames(stage.renderer, {} as Scene, {} as Camera);
    // The first picture of the board, and the look after it that finds nothing more to do.
    screen.frame();
    screen.frame();
    stage.drawn.length = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("draws the board once when it is first staged, shadows and all", async () => {
    vi.resetModules();
    const fresh = recorder();
    const { stageFrames } = await import("../src/render/frame.hot.ts");
    stageFrames(fresh.renderer, {} as Scene, {} as Camera);
    screen.frame();
    expect(fresh.drawn).toEqual([{ shadows: true }]);
  });

  it("does not wake up, let alone draw, while nothing changes", () => {
    expect(screen.asked()).toBe(false);
    expect(stage.drawn).toHaveLength(0);
  });

  it("draws one frame however many things asked for it", () => {
    frames.redraw();
    frames.redraw();
    frames.glow();
    screen.frame();
    expect(stage.drawn).toEqual([{ shadows: true }]);
  });

  it("goes back to sleep one frame after the last change", () => {
    frames.redraw();
    screen.frame();
    expect(screen.asked()).toBe(true);
    screen.frame();
    expect(screen.asked()).toBe(false);
    expect(stage.drawn).toHaveLength(1);
  });

  it("draws every frame of a movement, each with its shadows", () => {
    for (let i = 0; i < 6; i++) {
      // As an animation does: it moves on at the start of each frame.
      frames.redraw();
      screen.frame();
    }
    expect(stage.drawn).toHaveLength(6);
    expect(stage.drawn.every((frame) => frame.shadows)).toBe(true);
  });

  it("leaves the shadows alone for a glow", () => {
    frames.glow();
    screen.frame();
    expect(stage.drawn).toEqual([{ shadows: false }]);
  });

  it.each([60, 90, 120])("draws a pulsing glow thirty times a second at %i Hz", (rate) => {
    for (let i = 0; i < rate; i++) {
      frames.glow();
      screen.frame(rate);
    }
    expect(stage.drawn.length).toBeGreaterThanOrEqual(29);
    expect(stage.drawn.length).toBeLessThanOrEqual(31);
  });

  it("still draws a glow that had to wait, once nothing asks any more", () => {
    frames.glow();
    screen.frame();
    // Too soon after the last frame to be drawn in the next one.
    frames.glow();
    screen.frame();
    expect(stage.drawn).toHaveLength(1);
    screen.frame();
    expect(stage.drawn).toHaveLength(2);
  });

  it("does not hold a movement back to the pace of a glow", () => {
    frames.glow();
    screen.frame();
    frames.glow();
    frames.redraw();
    screen.frame();
    expect(stage.drawn).toEqual([{ shadows: false }, { shadows: true }]);
  });

  it("draws at once when told to, without waiting for a frame", () => {
    frames.redrawNow();
    expect(stage.drawn).toEqual([{ shadows: true }]);
  });

  it("leaves the very first picture to its frame, even when told to draw at once", async () => {
    vi.resetModules();
    const fresh = recorder();
    const first = await import("../src/render/frame.hot.ts");
    first.stageFrames(fresh.renderer, {} as Scene, {} as Camera);
    first.redrawNow();
    expect(fresh.drawn).toHaveLength(0);
    screen.frame();
    expect(fresh.drawn).toEqual([{ shadows: true }]);
  });

  it("asks for nothing before there is a stage", async () => {
    vi.resetModules();
    const unstaged = display();
    const { redraw, glow } = await import("../src/render/frame.hot.ts");
    redraw();
    glow();
    expect(unstaged.asked()).toBe(false);
  });
});
