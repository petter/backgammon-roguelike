import type { BufferGeometry, Mesh, MeshBasicMaterial } from "three";

type Lit = Mesh<BufferGeometry, MeshBasicMaterial>;

/** The lit route as it stands: what `paintGuide` reads on every step of its animations. */
export interface GuideLights {
  /** The line along the route, and the dark band under it. */
  line: Lit;
  under: Lit;
  /** The frame round where the route sets out from. */
  origin: Lit;
  chevrons: Lit[];
  /** How many of the chevrons lie on the route. */
  placed: number;
  /** How strongly the route's line is drawn. */
  strength: number;
  /** How far the flow has moved along the route, in chevrons. */
  flow: { at: number };
  /** How many chevrons have been revealed from the start of the route; fractional fades. */
  reveal: { at: number; level: number };
}

/** How much of a ribbon to draw, in whole triangles, for a share of the route. */
function drawn(ribbon: Lit, share: number): number {
  return Math.floor((ribbon.geometry.getAttribute("position").count * share) / 3) * 3;
}

/**
 * Lights the route as far as it has been revealed. Each chevron is brightest just as the
 * flow passes it, then fades behind it.
 */
export function paintGuide(lights: GuideLights): void {
  const { line, under, origin, chevrons, placed, flow, reveal } = lights;
  // The line draws on with the chevrons, from the start of the route.
  const share = placed > 0 ? Math.min(1, reveal.at / placed) : 0;
  line.geometry.setDrawRange(0, drawn(line, share));
  line.material.opacity = lights.strength * reveal.level;
  under.material.opacity = 0.35 * reveal.level;
  under.geometry.setDrawRange(0, drawn(under, share));
  origin.material.opacity = origin.visible ? 0.9 * reveal.level : 0;
  for (let i = 0; i < placed; i++) {
    const chevron = chevrons[i];
    if (!chevron) continue;
    const behind = (((flow.at - i) % 8) + 8) % 8;
    const shown = Math.min(1, Math.max(0, reveal.at - i)) * reveal.level;
    // The arrowhead stays at full strength: it marks where the route ends.
    const pulse = i === placed - 1 ? 1 : Math.max(0, 1 - behind / 3.5);
    chevron.material.opacity = shown * (0.65 + 0.35 * pulse);
  }
}
