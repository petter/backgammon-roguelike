import type { Camera, Scene, WebGLRenderer } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as Motion from "../src/render/motion.ts";

describe("animations of the scene", () => {
  let motion: typeof Motion;
  let drawn: boolean[];
  let frame: () => void;

  beforeEach(async () => {
    vi.resetModules();
    let waiting: FrameRequestCallback[] = [];
    let now = 0;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      waiting.push(callback),
    );
    frame = () => {
      now += 1000;
      const callbacks = waiting;
      waiting = [];
      for (const callback of callbacks) callback(now);
    };
    drawn = [];
    const shadowMap = { autoUpdate: true, needsUpdate: false };
    const renderer = { shadowMap, render: () => drawn.push(shadowMap.needsUpdate) };
    const { stageFrames } = await import("../src/render/frame.hot.ts");
    stageFrames(renderer as unknown as WebGLRenderer, {} as Scene, {} as Camera);
    frame();
    frame();
    drawn.length = 0;
    motion = await import("../src/render/motion.ts");
  });
  afterEach(() => vi.unstubAllGlobals());

  it("redraws the scene with its shadows on each step of a move", () => {
    const checker = { y: 0 };
    motion.move(checker, { y: 1, duration: 1 }).progress(0.5);
    frame();
    expect(checker.y).toBeGreaterThan(0);
    expect(drawn).toEqual([true]);
  });

  it("redraws on each step of a run of moves", () => {
    const checker = { y: 0 };
    motion
      .moves()
      .to(checker, { y: 1, duration: 1 })
      .to(checker, { y: 0, duration: 1 })
      .progress(0.25);
    frame();
    expect(drawn).toEqual([true]);
  });

  it("redraws without the shadows on each step of a change of light", () => {
    const light = { opacity: 0 };
    motion.shine(light, { opacity: 1, duration: 1 }).progress(0.5);
    motion.shines().to(light, { opacity: 0, duration: 1 }).progress(0.5);
    frame();
    expect(drawn).toEqual([false]);
  });

  it("still runs what the animation itself does on each step", () => {
    const steps = vi.fn<() => void>();
    motion.shine({ at: 0 }, { at: 1, duration: 1, onUpdate: steps }).progress(0.5);
    frame();
    expect(steps).toHaveBeenCalled();
    expect(drawn).toEqual([false]);
  });

  it("draws nothing for an animation that is paused", () => {
    motion.shine({ at: 0 }, { at: 1, duration: 1, paused: true });
    frame();
    expect(drawn).toEqual([]);
  });
});
