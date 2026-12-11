import type { Outcome } from "./crestArt.ts";
import { drift, type Particle, spawn, stepSparks, type Swarm } from "./sparks.hot.ts";

export interface Sparks {
  /** Starts the ambient drift for this outcome; nothing shows until then. */
  start: (outcome: Outcome) => void;
  /** One explosion from a point in viewport pixels. */
  burst: (x: number, y: number) => void;
  stop: () => void;
}

const MAX = 600;

function blank(): Particle {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 0,
    size: 0,
    hue: 0,
    streak: false,
    sway: 0,
    drag: 0,
  };
}

/**
 * Particles over the result screen: a burst when the crest lands, then embers rising for the
 * winner or ash falling for the loser. Drawn on one canvas that fills the window. The
 * frame-by-frame work is in `sparks.hot.ts`.
 */
export function createSparks(canvas: HTMLCanvasElement): Sparks {
  const context = canvas.getContext("2d");
  const swarm: Swarm = {
    particles: Array.from({ length: MAX }, blank),
    count: 0,
    victory: true,
    debt: 0,
  };
  let frame = 0;
  let last = 0;

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!context) return;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    stepSparks(swarm, context, dt, window.innerWidth, window.innerHeight);
  };

  /** A particle thrown out from a point, at a speed between `slow` and `slow + spread`. */
  const fling = (x: number, y: number, slow: number, spread: number, lift: number) => {
    const p = spawn(swarm);
    if (!p) return null;
    const angle = Math.random() * Math.PI * 2;
    const speed = slow + Math.random() * spread;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed - lift;
    p.age = 0;
    return p;
  };

  window.addEventListener("resize", resize);

  return {
    start(next) {
      swarm.victory = next === "victory";
      swarm.count = 0;
      swarm.debt = 0;
      resize();
      // Ash is already falling everywhere when the screen opens, not only at the top.
      if (next === "defeat") {
        for (let i = 0; i < 70; i++) {
          drift(swarm, window.innerWidth, window.innerHeight);
          const p = swarm.particles[swarm.count - 1];
          if (!p) break;
          p.y = Math.random() * window.innerHeight;
          p.age = Math.random() * p.life * 0.5;
        }
      }
      cancelAnimationFrame(frame);
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    burst(x, y) {
      const { victory } = swarm;
      // The loser's crest throws a few dying embers among the dust.
      if (!victory) {
        for (let i = 0; i < 24; i++) {
          const p = fling(x, y, 200, 380, 60);
          if (!p) break;
          p.life = 0.5 + Math.random() * 0.7;
          p.size = 1 + Math.random() * 1.4;
          p.hue = 6 + Math.random() * 14;
          p.streak = true;
          p.sway = 0;
          p.drag = 2;
        }
      }
      const count = victory ? 160 : 70;
      for (let i = 0; i < count; i++) {
        const p = victory ? fling(x, y, 250, 650, 120) : fling(x, y, 80, 260, 0);
        if (!p) break;
        p.life = victory ? 0.8 + Math.random() * 1.1 : 1.2 + Math.random() * 1.2;
        p.size = victory ? 1.4 + Math.random() * 2.2 : 1.5 + Math.random() * 2.5;
        p.hue = victory ? 30 + Math.random() * 25 : -1;
        p.streak = victory;
        p.sway = Math.random() * Math.PI * 2;
        p.drag = victory ? 1.6 : 3;
      }
    },
    stop() {
      cancelAnimationFrame(frame);
      swarm.count = 0;
      context?.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
