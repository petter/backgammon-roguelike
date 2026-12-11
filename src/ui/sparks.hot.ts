/**
 * The particles of the result screen: stepped and drawn every frame, up to six hundred of
 * them, so nothing here may leave garbage behind. The particles are made once and reused;
 * their colours are picked from tables made once, with the fade applied as the canvas's
 * own opacity instead of a new colour string per particle per frame.
 */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds lived, and seconds it may live. */
  age: number;
  life: number;
  size: number;
  /** Degrees round the colour wheel; below zero for grey ash. */
  hue: number;
  /** Sparks are drawn as streaks along their motion; embers and ash as soft dots. */
  streak: boolean;
  /** Ash sways from side to side as it falls. */
  sway: number;
  /** How quickly the air slows it, per second. */
  drag: number;
}

/** Every particle there can be. The first `count` are alive, oldest first. */
export interface Swarm {
  particles: Particle[];
  count: number;
  /** Whether the winner's embers or the loser's ash. */
  victory: boolean;
  /** Ambient particles owed since the last frame; one is let go for each whole one. */
  debt: number;
}

/** The hues a particle can have, as whole degrees from 0. */
const HUES = 64;
/** How finely a streak's brightness is told apart as it fades. */
const LIGHTS = 16;
const ASH = "hsl(220 8% 70%)";

/** Colours that depend on nothing but hue, and for streaks on brightness too; made once. */
const EMBER: string[] = [];
const DYING: string[] = [];
const STREAK: string[] = [];
for (let hue = 0; hue < HUES; hue++) {
  EMBER.push(`hsl(${hue} 100% 62%)`);
  DYING.push(`hsl(${hue} 90% 45%)`);
  for (let light = 0; light < LIGHTS; light++) {
    STREAK.push(`hsl(${hue} 100% ${60 + (30 * light) / (LIGHTS - 1)}%)`);
  }
}

function hueIndex(hue: number): number {
  return Math.min(HUES - 1, Math.max(0, Math.round(hue)));
}

/**
 * Brings the next spare particle to life and returns it for the caller to set up, or
 * nothing when all are in use. Every field must be set: it holds a dead particle's values.
 */
export function spawn(swarm: Swarm): Particle | undefined {
  if (swarm.count >= swarm.particles.length) return undefined;
  return swarm.particles[swarm.count++];
}

/** One ambient particle: an ember rising for the winner, ash falling for the loser. */
export function drift(swarm: Swarm, width: number, height: number): void {
  const p = spawn(swarm);
  if (!p) return;
  p.x = Math.random() * width;
  p.age = 0;
  p.streak = false;
  p.drag = 0;
  if (swarm.victory) {
    p.y = height + 10;
    p.vx = (Math.random() - 0.5) * 20;
    p.vy = -(40 + Math.random() * 90);
    p.life = 4 + Math.random() * 4;
    p.size = 1 + Math.random() * 2.4;
    p.hue = 32 + Math.random() * 18;
  } else {
    p.y = -10;
    p.vx = (Math.random() - 0.5) * 10;
    p.vy = 35 + Math.random() * 45;
    p.life = 8 + Math.random() * 6;
    p.size = 0.6 + Math.random() * 2.6;
    // Mostly grey ash, now and then a dying red ember.
    p.hue = Math.random() < 0.15 ? 8 : -1;
  }
  p.sway = Math.random() * Math.PI * 2;
}

function move(p: Particle, dt: number): void {
  p.vx *= 1 - p.drag * dt;
  p.vy *= 1 - p.drag * dt;
  if (p.streak) {
    // Sparks fly out, slow in the air and fall.
    p.vy += 260 * dt;
  } else {
    p.sway += dt * 1.5;
    p.vx += Math.sin(p.sway) * 14 * dt;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

function paint(context: CanvasRenderingContext2D, p: Particle, victory: boolean, dt: number): void {
  const fade = 1 - p.age / p.life;
  if (p.streak) {
    context.globalAlpha = Math.max(0, fade);
    context.strokeStyle =
      STREAK[hueIndex(p.hue) * LIGHTS + Math.round(Math.max(0, fade) * (LIGHTS - 1))] ?? ASH;
    context.lineWidth = p.size;
    context.beginPath();
    // A streak reaches back along where it has just come from.
    context.moveTo(p.x - p.vx * dt * 3, p.y - p.vy * dt * 3);
    context.lineTo(p.x, p.y);
    context.stroke();
    return;
  }
  // Ambient particles fade in and out over a couple of seconds, so none pops. A burst's
  // dust (it has drag) is there at once and just fades.
  const alpha =
    p.drag > 0 ? fade * 1.75 : Math.min(1, p.age * 2) * Math.min(1, (p.life - p.age) / 2);
  context.beginPath();
  if (p.hue < 0) {
    // Ash: thin flakes that turn over as they sway down.
    context.globalAlpha = Math.min(1, Math.max(0, alpha * 0.4));
    context.fillStyle = ASH;
    context.ellipse(p.x, p.y, p.size * 1.3, p.size * 0.45, p.sway, 0, Math.PI * 2);
  } else if (victory) {
    // Victory's embers glow; the loser's few red ones are dim and small.
    context.globalAlpha = Math.min(1, Math.max(0, alpha * 0.85));
    context.fillStyle = EMBER[hueIndex(p.hue)] ?? ASH;
    context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  } else {
    context.globalAlpha = Math.min(1, Math.max(0, alpha * 0.5));
    context.fillStyle = DYING[hueIndex(p.hue)] ?? ASH;
    context.arc(p.x, p.y, Math.min(p.size, 1.6), 0, Math.PI * 2);
  }
  context.fill();
}

/**
 * One frame: lets go the ambient particles that are due, moves every particle on by `dt`
 * seconds, drops the ones whose time is up and draws the rest.
 */
export function stepSparks(
  swarm: Swarm,
  context: CanvasRenderingContext2D,
  dt: number,
  width: number,
  height: number,
): void {
  swarm.debt += dt * (swarm.victory ? 28 : 22);
  while (swarm.debt >= 1) {
    drift(swarm, width, height);
    swarm.debt -= 1;
  }
  context.clearRect(0, 0, width, height);
  context.globalCompositeOperation = swarm.victory ? "lighter" : "source-over";
  context.lineCap = "round";
  const { particles } = swarm;
  let alive = 0;
  for (let i = 0; i < swarm.count; i++) {
    const p = particles[i];
    if (!p) continue;
    p.age += dt;
    if (p.age >= p.life) continue;
    move(p, dt);
    paint(context, p, swarm.victory, dt);
    // The living close ranks, in order; the dead one changes places to be used again.
    const spare = particles[alive];
    if (spare && alive !== i) {
      particles[alive] = p;
      particles[i] = spare;
    }
    alive++;
  }
  swarm.count = alive;
  context.globalAlpha = 1;
}
