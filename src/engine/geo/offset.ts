import type { Pt } from './crs';
import { REGION_SLOP_M, ringA2 } from './mm';
import { subtractAll, type Region } from './region';

/** Largest allowed gap between the true setback circle and the circumscribing polygon, metres. */
const CIRCUMSCRIBE_GAP_M = 0.0005;

/**
 * Convex buffer of segment a-b: convex hull of a regular polygon circumscribing the circle of radius r,
 * placed at a and at b. It always CONTAINS the true capsule, so the eroded region can only be too small, never too big.
 * (Clipper2-js ClipperOffset was replaced here: it emits an occasional arc vertex ~7 cm inside the radius, found by the
 * independent distance check, see D-26.)
 */
export function capsule(a: Pt, b: Pt, r: number, gapM: number = CIRCUMSCRIBE_GAP_M): Pt[] {
  const N = Math.min(2048, Math.max(32, Math.ceil(Math.PI * Math.sqrt(r / gapM))));
  const R = r / Math.cos(Math.PI / N); // vertex radius so that every polygon face is at distance >= r from the centre
  const pts: Pt[] = [];
  for (let k = 0; k < N; k++) {
    const th = (2 * Math.PI * (k + 0.5)) / N;
    const dx = R * Math.cos(th), dy = R * Math.sin(th);
    pts.push([a[0] + dx, a[1] + dy], [b[0] + dx, b[1] + dy]);
  }
  return hull(pts);
}

/** Andrew's monotone chain, CCW, no repeated end point. */
function hull(points: Pt[]): Pt[] {
  const p = points.slice().sort((u, v) => u[0] - v[0] || u[1] - v[1]);
  const cross = (o: Pt, u: Pt, v: Pt) => (u[0] - o[0]) * (v[1] - o[1]) - (u[1] - o[1]) * (v[0] - o[0]);
  const lower: Pt[] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  const upper: Pt[] = [];
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

/**
 * Buildable region of a plot when edge i must keep at least dist[i] metres clear (D-7).
 * A point is kept only if its Euclidean distance to every boundary SEGMENT i is >= dist[i],
 * i.e. region = plot minus the union of round-capped buffers of each edge.
 * Result may be empty, may have several parts (disconnected) and is conservative by 2 mm.
 * `dist[i]` belongs to the edge from plot[i] to plot[i+1] of the ring as given (either orientation).
 *
 * Error budget (measured, tests/unit/erode-margin.test.ts): circumscribed polygon adds <= 0.5 mm, snapping the
 * hull and the boolean results to the mm grid costs <= 1.4 mm, the slop is 2 mm: every region point is >= d from the edge.
 */
export function erodeByEdges(plot: Pt[], dist: number[]): Region {
  if (dist.length !== plot.length) throw new Error('erodeByEdges: one distance per edge is required');
  const n = plot.length;
  const cw = ringA2(plot) < 0;
  // normalise to CCW; reversed ring edge j is input edge (n-2-j) mod n, traversed backwards
  const ring = cw ? plot.slice().reverse() : plot;
  const dd = cw ? ring.map((_, j) => dist[(n - 2 - j + n) % n]) : dist;
  const cuts: Pt[][] = [];
  for (let i = 0; i < n; i++) {
    if (!(dd[i] > 0)) continue;
    cuts.push(capsule(ring[i], ring[(i + 1) % n], dd[i] + REGION_SLOP_M));
  }
  return subtractAll(ring, cuts).filter((r) => ringA2(r) !== 0);
}

/** Half-plane { p : dot(p - a, n) >= t } as a large quad, to be intersected with a plot-sized region. */
export function halfPlane(a: Pt, n: Pt, t: number, reach: number): Region {
  const u: Pt = [-n[1], n[0]];
  const q: Pt = [a[0] + n[0] * t, a[1] + n[1] * t];
  const p1: Pt = [q[0] - u[0] * reach, q[1] - u[1] * reach];
  const p2: Pt = [q[0] + u[0] * reach, q[1] + u[1] * reach];
  const p3: Pt = [p2[0] + n[0] * reach, p2[1] + n[1] * reach];
  const p4: Pt = [p1[0] + n[0] * reach, p1[1] + n[1] * reach];
  const ring: Pt[] = [p1, p2, p3, p4];
  return [ringA2(ring) < 0 ? ring.reverse() : ring];
}
