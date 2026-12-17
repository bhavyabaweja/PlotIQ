import type { Pt } from './geo/crs';
import { openRing, validatePlot, type PolygonIssue } from './geo/polygon';
import { ringA2, snapPt } from './geo/mm';
import type { EdgeSpec, Plot } from './model/types';

export type PlotIssue = PolygonIssue | 'road-needs-row' | 'edge-count-mismatch' | 'planned-on-non-road' | 'collapsed-by-snapping';
export type MakePlot = { ok: true; plot: Plot } | { ok: false; issues: PlotIssue[] };

/**
 * Normalise a plot: snap to mm, drop duplicate points, orient counter-clockwise, validate, and map
 * the caller's edge specs onto the normalised ring. `edges[i]` is the edge from ring[i] to ring[i+1]
 * of the ring AS PASSED IN; if the ring has to be reversed the specs are re-indexed.
 */
export function makePlot(input: Pt[], edges?: EdgeSpec[], limits?: { minAreaM2: number; maxAreaM2: number }): MakePlot {
  const snapped = openRing(input.map(snapPt), 1e-9);
  if (snapped.length < input.length - 1 && snapped.length < 3) return { ok: false, issues: ['collapsed-by-snapping'] };
  const v = validatePlot(snapped, limits);
  if (!v.ok) return { ok: false, issues: v.issues };
  const n = snapped.length;
  const specs: EdgeSpec[] = edges ?? snapped.map(() => ({ role: 'neighbour' as const }));
  if (specs.length !== n) return { ok: false, issues: ['edge-count-mismatch'] };
  const issues: PlotIssue[] = [];
  for (const e of specs) {
    if (e.role === 'road' && !(e.rowM && e.rowM > 0)) issues.push('road-needs-row');
    if (e.role !== 'road' && e.planned) issues.push('planned-on-non-road');
  }
  if (issues.length) return { ok: false, issues };
  const cw = ringA2(snapped) < 0;
  const ring = cw ? snapped.slice().reverse() : snapped;
  const mapped = cw ? ring.map((_, j) => specs[(n - 2 - j + n) % n]) : specs.slice();
  return { ok: true, plot: { ring, edges: mapped, a2: ringA2(ring) } };
}

/** Inward unit normal of edge i (left of a counter-clockwise edge). */
export function inwardNormal(plot: Plot, i: number): Pt {
  const a = plot.ring[i], b = plot.ring[(i + 1) % plot.ring.length];
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
  return [-dy / l, dx / l];
}
