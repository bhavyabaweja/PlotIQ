import type { Pt } from '../engine/geo/crs';
import type { EdgeSpec } from '../engine/model/types';

const segDist = (p: Pt, a: Pt, b: Pt): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
};
const mid = (r: Pt[], i: number): Pt => { const a = r[i], b = r[(i + 1) % r.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };

/** A new plot starts with its longest side as the road (ROW 16 m, to be set by the user) and the rest neighbours. */
export function defaultEdges(ring: Pt[]): EdgeSpec[] {
  const len = ring.map((p, i) => Math.hypot(ring[(i + 1) % ring.length][0] - p[0], ring[(i + 1) % ring.length][1] - p[1]));
  const k = len.indexOf(Math.max(...len));
  return ring.map((_, i) => (i === k ? { role: 'road' as const, rowM: 16 } : { role: 'neighbour' as const }));
}

/**
 * Keep each side's role and ROW when the user moves, adds or deletes a corner.
 * Same number of corners: sides keep their index. Otherwise a side takes the spec of the old side nearest its midpoint
 * (so both halves of a split road side stay road).
 */
export function carryEdges(oldRing: Pt[], oldEdges: EdgeSpec[], newRing: Pt[]): EdgeSpec[] {
  if (oldRing.length === newRing.length && oldEdges.length === newRing.length) return oldEdges.map((e) => ({ ...e }));
  return newRing.map((_, i) => {
    const c = mid(newRing, i);
    let best = 0, bd = Infinity;
    for (let k = 0; k < oldRing.length; k++) { const d = segDist(c, oldRing[k], oldRing[(k + 1) % oldRing.length]); if (d < bd) { bd = d; best = k; } }
    return { ...(oldEdges[best] ?? { role: 'neighbour' as const }) };
  });
}
