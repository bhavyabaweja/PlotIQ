import polygonClipping from 'polygon-clipping';
import type { Pt } from './crs';
import { area } from './polygon';

export interface Footprint { id: string; rings: Pt[][]; } // outer rings (holes ignored for overlap screening)

const bbox = (r: Pt[]) => r.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])] as [number, number, number, number], [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number]);

/** Footprints whose overlap with the plot exceeds `minOverlapM2`. Bounding boxes screen first. */
export function overlappingFootprints(plot: Pt[], footprints: Footprint[], minOverlapM2 = 1): { id: string; overlapM2: number }[] {
  const pb = bbox(plot);
  const out: { id: string; overlapM2: number }[] = [];
  const closed = (r: Pt[]) => [...r, r[0]] as [number, number][];
  for (const f of footprints) {
    let overlap = 0;
    for (const ring of f.rings) {
      const b = bbox(ring);
      if (b[2] < pb[0] || b[0] > pb[2] || b[3] < pb[1] || b[1] > pb[3]) continue;
      try {
        const inter = polygonClipping.intersection([closed(plot)], [closed(ring)]);
        for (const poly of inter) overlap += area((poly[0] as Pt[]).slice(0, -1)) - poly.slice(1).reduce((s, h) => s + area((h as Pt[]).slice(0, -1)), 0);
      } catch { /* degenerate footprint: ignore */ }
    }
    if (overlap > minOverlapM2) out.push({ id: f.id, overlapM2: overlap });
  }
  return out;
}
