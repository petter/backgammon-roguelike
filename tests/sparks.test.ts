import { describe, expect, it, vi } from "vitest";

import { drift, type Particle, spawn, stepSparks, type Swarm } from "../src/ui/sparks.hot.ts";

function swarmOf(size: number, victory = true): Swarm {
  const particles = Array.from({ length: size }, (): Particle => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 0,
    size: 1,
    hue: 40,
    streak: false,
    sway: 0,
    drag: 0,
  }));
  return { particles, count: 0, victory, debt: 0 };
}

/** A swarm that lets go no ambient particles by itself, so a test sees only its own. */
function still(size: number): Swarm {
  const swarm = swarmOf(size);
  swarm.debt = Number.NEGATIVE_INFINITY;
  return swarm;
}

/** A canvas that only counts what is drawn on it. */
function canvas() {
  const context = {
    clearRect: vi.fn<() => void>(),
    beginPath: vi.fn<() => void>(),
    moveTo: vi.fn<() => void>(),
    lineTo: vi.fn<() => void>(),
    arc: vi.fn<() => void>(),
    ellipse: vi.fn<() => void>(),
    fill: vi.fn<() => void>(),
    stroke: vi.fn<() => void>(),
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "butt",
    globalCompositeOperation: "source-over",
  };
  return context as typeof context & CanvasRenderingContext2D;
}

/** Brings a particle to life that lasts `life` seconds. */
function lit(swarm: Swarm, life: number): Particle {
  const p = spawn(swarm);
  if (!p) throw new Error("The swarm is full");
  p.age = 0;
  p.life = life;
  return p;
}

describe("the result screen's particles", () => {
  it("draws every living particle and drops those whose time is up", () => {
    const swarm = still(8);
    const short = lit(swarm, 0.1);
    const long = lit(swarm, 10);
    const context = canvas();
    stepSparks(swarm, context, 0.016, 100, 100);
    expect(context.fill).toHaveBeenCalledTimes(2);
    stepSparks(swarm, context, 0.2, 100, 100);
    expect(swarm.count).toBe(1);
    expect(swarm.particles[0]).toBe(long);
    // The dead one is kept, behind the living, to be used again.
    expect(swarm.particles).toContain(short);
  });

  it("keeps the living in the order they were let go", () => {
    const swarm = still(8);
    const lives = [5, 0.1, 6, 0.1, 7];
    const made = lives.map((life) => lit(swarm, life));
    stepSparks(swarm, canvas(), 0.5, 100, 100);
    expect(swarm.particles.slice(0, swarm.count)).toEqual([made[0], made[2], made[4]]);
  });

  it("never makes a particle, or loses one, however long it runs", () => {
    const swarm = swarmOf(40, false);
    const all = new Set(swarm.particles);
    const context = canvas();
    for (let frame = 0; frame < 2000; frame++) stepSparks(swarm, context, 0.05, 300, 300);
    expect(swarm.particles).toHaveLength(40);
    expect(new Set(swarm.particles)).toEqual(all);
    expect(swarm.count).toBeGreaterThan(0);
    expect(swarm.count).toBeLessThanOrEqual(40);
  });

  it("lets go no more particles than there are", () => {
    const swarm = swarmOf(3);
    for (let i = 0; i < 10; i++) drift(swarm, 100, 100);
    expect(swarm.count).toBe(3);
    expect(spawn(swarm)).toBeUndefined();
  });

  it("lets embers rise for the winner and ash fall for the loser", () => {
    const won = swarmOf(1, true);
    drift(won, 100, 100);
    expect(won.particles[0]?.vy).toBeLessThan(0);
    const lost = swarmOf(1, false);
    drift(lost, 100, 100);
    expect(lost.particles[0]?.vy).toBeGreaterThan(0);
  });

  it("draws a spark as a streak and fades it through the canvas, not a new colour", () => {
    const swarm = still(2);
    const spark = lit(swarm, 1);
    spark.streak = true;
    spark.vx = 100;
    const context = canvas();
    const alphas: number[] = [];
    context.stroke = vi.fn<() => void>(() => {
      alphas.push(context.globalAlpha);
    });
    stepSparks(swarm, context, 0.25, 100, 100);
    stepSparks(swarm, context, 0.25, 100, 100);
    expect(alphas).toEqual([0.75, 0.5]);
    expect(context.strokeStyle).toMatch(/^hsl\(40 100% \d+(\.\d+)?%\)$/);
    // Left as it was found, for whatever draws on the canvas next.
    expect(context.globalAlpha).toBe(1);
  });
});
