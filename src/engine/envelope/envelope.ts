// The legal height limit is a CONTINUOUS function of plan position (MR 55 ข้อ ๔๔, matrix H1):
//   h(p) <= 2 * d(p),  d(p) = perpendicular horizontal distance from p to the opposite boundary of the road.
// For a straight road of right-of-way W whose near boundary is plot edge i, d(p) = W + t(p), where t(p)
// is the inward perpendicular distance of p from the line through edge i. So the limit is an INCLINED PLANE
// rising 2 m per metre away from the road. It is not stepped. Stepped slices (`envelopeSteps`) exist only
// to draw it; legal checks use `limitAt` and exact vertex tests (decision D-25).
import type { Pt } from '../geo/crs';
import { halfPlane } from '../geo/offset';
import { intersect, regionOf, type Region } from '../geo/region';
import type { Plot } from '../model/types';
import { inwardNormal } from '../plot';
import { dotPt } from './vec';

export interface EnvelopePlane { edge: number; rowM: number; point: Pt; nIn: Pt }

/**
 * One plane per road edge. Default is the STRICT reading (D-3): the height must satisfy the limit of
 * every road edge (the minimum over roads). The permissive "wider road governs" cases of ข้อ ๔๕-๔๖
 * (matrix H2, H3) are not applied. Assumes the road is straight and parallel to the plot edge, and that
 * the plot edge is the near road boundary; both are assumptions the UI must show.
 */
export function envelopePlanes(plot: Plot): EnvelopePlane[] {
  const out: EnvelopePlane[] = [];
  plot.edges.forEach((e, i) => { if (e.role === 'road') out.push({ edge: i, rowM: e.rowM!, point: plot.ring[i], nIn: inwardNormal(plot, i) }); });
  return out;
}
/** Height limit (m) from one road plane at plan position p. */
export const planeLimit = (pl: EnvelopePlane, p: Pt): number => 2 * (dotPt([p[0] - pl.point[0], p[1] - pl.point[1]], pl.nIn) + pl.rowM);
/** Height limit (m) at p: the minimum over all road planes; Infinity if the plot has no road edge. */
export const limitAt = (planes: EnvelopePlane[], p: Pt): number => planes.reduce((m, pl) => Math.min(m, planeLimit(pl, p)), Infinity);

/** Region of `base` where a part reaching `topZ` metres is allowed by every plane. Exactly linear, so conservative by 1 mm. */
export function envelopeRegion(base: Region, planes: EnvelopePlane[], topZ: number, reach: number): Region {
  let r = base;
  for (const pl of planes) {
    const t = topZ / 2 - pl.rowM + 0.002; // need  dot(p - point, n) >= topZ/2 - ROW   (+2 mm slop = 4 mm of height; grid snapping costs <= 1.4 mm)
    r = intersect(r, halfPlane(pl.point, pl.nIn, t, reach));
    if (r.length === 0) break;
  }
  return r;
}

/** Visualisation only: the continuous envelope sampled as floor-by-floor slices of `base`. NOT a legal rule. */
export function envelopeSteps(base: Region, planes: EnvelopePlane[], floorHeightM: number, maxFloors: number, parapetM: number, reach: number): { level: number; z1M: number; region: Region }[] {
  const out: { level: number; z1M: number; region: Region }[] = [];
  for (let k = 1; k <= maxFloors; k++) {
    const z1 = k * floorHeightM;
    const region = envelopeRegion(base, planes, z1 + parapetM, reach);
    if (region.length === 0) break;
    out.push({ level: k, z1M: z1, region });
  }
  return out;
}
export const reachOf = (plot: Plot): number => {
  const xs = plot.ring.map((p) => p[0]), ys = plot.ring.map((p) => p[1]);
  return 2 * Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 20;
};
export { regionOf };
