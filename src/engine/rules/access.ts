// Fire-lane, frontage and building-line geometry (matrix S9, S10, S14, S18). Production implementation: polygon booleans.
// The independent validator re-derives each of these with different methods (validate/independent.ts).
import type { Pt } from '../geo/crs';
import { ringA2 } from '../geo/mm';
import { capsule } from '../geo/offset';
import { difference, intersect, regionA2, regionOf, subtractAll, unionAll, type Region } from '../geo/region';
import { ringBoundaryToSegDist } from '../geo/exact';
import type { Plot } from '../model/types';
import { inwardNormal } from '../plot';

export const FIRE_LANE_M = 6;
export const FRONTAGE_STRIP_M = 12;
/** Tolerance of the free-frontage test: the probe strip lies 4 mm inside the edge and the buffer overshoots by up to BUFFER_GAP_M. */
export const STRIP_TOL_M = 0.012;

/** Gap allowed between the true buffer and the circumscribing polygon used for AREAS and probes (m). */
export const BUFFER_GAP_M = 0.005;
const SIMPLIFY_M = 0.003;
const bufCache = new Map<string, Region>();

/** Douglas-Peucker on a closed ring: keeps a subset of the vertices, never moving the outline more than `tol`. */
export function simplifyRing(ring: Pt[], tol: number): Pt[] {
  if (ring.length <= 4) return ring;
  const dist = (p: Pt, a: Pt, b: Pt) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return L === 0 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / L; };
  const keep = new Array(ring.length).fill(false);
  const rec = (i: number, j: number) => { // chain i..j (indices into the doubled ring)
    let worst = -1, w = -1;
    for (let k = i + 1; k < j; k++) { const d = dist(ring[k % ring.length], ring[i % ring.length], ring[j % ring.length]); if (d > worst) { worst = d; w = k; } }
    if (worst > tol) { keep[w % ring.length] = true; rec(i, w); rec(w, j); }
  };
  let far = 0, fd = -1;
  for (let k = 1; k < ring.length; k++) { const d = Math.hypot(ring[k][0] - ring[0][0], ring[k][1] - ring[0][1]); if (d > fd) { fd = d; far = k; } }
  keep[0] = true; keep[far] = true;
  rec(0, far); rec(far, ring.length);
  return ring.filter((_, k) => keep[k]);
}

/**
 * Region within `r` of the rings, always CONTAINING the true buffer (capsules circumscribe the discs, by at most BUFFER_GAP_M).
 * Built from the outline of the union of all rings, so twenty stacked floors cost one outline.
 */
export function bufferRegion(rings: Pt[][], r: number): Region {
  const base = unionAll(rings);
  const simple = base.map((q) => simplifyRing(q, SIMPLIFY_M));
  const key = JSON.stringify([base, r]);
  const hit = bufCache.get(key);
  if (hit) return hit;
  const parts: Pt[][] = base.filter((q) => ringA2(q) > 0);
  // simplified outline within SIMPLIFY_M of the true one, buffered by r + SIMPLIFY_M: still contains the true buffer
  for (const ring of simple) for (let i = 0; i < ring.length; i++) parts.push(capsule(ring[i], ring[(i + 1) % ring.length], r + SIMPLIFY_M, BUFFER_GAP_M));
  const res = unionAll(parts);
  if (bufCache.size > 50) bufCache.clear();
  bufCache.set(key, res);
  return res;
}

export interface FireLane {
  /** True when a clear 6 m band around the rings lies entirely inside the plot (exact distances). */
  capacityOk: boolean;
  /** How far inside 6 m the nearest approach to the plot boundary is (m); 0 when the band fits. */
  reachOutsideM: number;
  /** Twice the band's area (mm^2): ground that would be paved for the lane. Overestimates by <= BUFFER_GAP_M x perimeter. */
  bandA2: number;
  /** Number of separate pieces of the band: 1 means one connected loop. */
  pieces: number;
}

/** The 6 m band beside the rings, inside the plot (for drawing). */
export function band(plot: Plot, rings: Pt[][], widthM = FIRE_LANE_M): Pt[][] {
  if (rings.length === 0) return [];
  return difference(intersect(bufferRegion(rings, widthM), regionOf(plot.ring)), unionAll(rings)).filter((r) => Math.abs(ringA2(r)) >= 0.5 * 2e6);
}

export function fireLane(plot: Plot, rings: Pt[][], widthM = FIRE_LANE_M, allRings: Pt[][] = rings): FireLane {
  if (rings.length === 0) return { capacityOk: true, reachOutsideM: 0, bandA2: 0, pieces: 0 };
  let nearest = Infinity;
  for (const r of rings) for (let i = 0; i < plot.ring.length; i++) nearest = Math.min(nearest, ringBoundaryToSegDist(r, plot.ring[i], plot.ring[(i + 1) % plot.ring.length]));
  const reach = Math.max(0, widthM - nearest);
  const band = difference(intersect(bufferRegion(rings, widthM), regionOf(plot.ring)), unionAll(allRings));
  return { capacityOk: reach <= 0.0005, reachOutsideM: reach, bandA2: regionA2(band), pieces: band.filter((r) => ringA2(r) > 0).length };
}

const edgeFrame = (plot: Plot, i: number) => {
  const a = plot.ring[i], b = plot.ring[(i + 1) % plot.ring.length];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  return { a, b, len, u, n: inwardNormal(plot, i) };
};
const extentAlong = (reg: Region, u: Pt): number => {
  let lo = Infinity, hi = -Infinity;
  for (const r of reg) for (const p of r) { const t = p[0] * u[0] + p[1] * u[1]; lo = Math.min(lo, t); hi = Math.max(hi, t); }
  return hi > lo ? hi - lo : 0;
};

/** Longest stretch of plot edge `i` that stays at least `d` from every ring (probe strip 4 mm deep minus the buffer). */
export function longestFreeRunM(plot: Plot, i: number, rings: Pt[][], d: number): number {
  const { a, b, u, n } = edgeFrame(plot, i);
  const probe: Pt[] = [a, b, [b[0] + n[0] * 0.004, b[1] + n[1] * 0.004], [a[0] + n[0] * 0.004, a[1] + n[1] * 0.004]];
  const blocked = rings.length ? bufferRegion(rings, Math.max(0, d - STRIP_TOL_M)) : [];
  const free = subtractAll(probe, blocked);
  let best = 0;
  // pieces of the free strip: each outer ring is one run
  for (const r of free) if (ringA2(r) > 0) best = Math.max(best, extentAlong([r], u));
  return best;
}

/** Length along road edge `i` of the part of the building within `depth` of it (projection onto the edge direction). */
/** "Within 20 m" is inclusive: the band is 1 mm deeper so a building touching the 20 m line counts. */
export const BAND_TOL_M = 0.001;
export function buildingLineM(plot: Plot, i: number, rings: Pt[][], depth = 20): number {
  const { a, b, u, n } = edgeFrame(plot, i);
  depth += BAND_TOL_M;
  const R = 2 * Math.max(...plot.ring.map((p) => Math.hypot(p[0] - a[0], p[1] - a[1]))) + 100; // just beyond the plot: huge coordinates upset the sweep
  const band: Pt[] = [[a[0] - u[0] * R, a[1] - u[1] * R], [b[0] + u[0] * R, b[1] + u[1] * R], [b[0] + u[0] * R + n[0] * depth, b[1] + u[1] * R + n[1] * depth], [a[0] - u[0] * R + n[0] * depth, a[1] - u[1] * R + n[1] * depth]];
  return extentAlong(intersect(unionAll(rings), regionOf(band)), u);
}

export const edgeLengthM = (plot: Plot, i: number) => edgeFrame(plot, i).len;
export const plotPerimeterM = (plot: Plot) => plot.ring.reduce((s, _, i) => s + edgeFrame(plot, i).len, 0);
