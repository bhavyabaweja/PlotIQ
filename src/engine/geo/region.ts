// Region = a set of polygons with holes, as rings in metres. Outer rings have positive (CCW)
// orientation, holes negative. Booleans run in `polygon-clipping` (sweep line, float) and every result is snapped
// to the 1 mm grid, so areas stay exact integers (mm.ts). Clipper2-js was evaluated and rejected (D-26): its
// Union/Offset lost up to 0.1 m2 and left setback regions up to 4 cm too generous on ~0.3% of edge checks.
import polygonClipping from 'polygon-clipping';
import type { Pt } from './crs';
import { MM, ringA2, toMm } from './mm';

export type Region = Pt[][];
type Ring = [number, number][];
type MP = polygonClipping.MultiPolygon;

const closed = (r: Pt[]): Ring => [...r, r[0]] as Ring;
const polyOf = (r: Pt[]): MP => [[closed(r)]] as MP;

/** Outer rings minus holes, as a MultiPolygon (holes need no pairing with their outer ring). */
function toMP(reg: Region): MP {
  const outers = reg.filter((r) => ringA2(r) > 0);
  const holes = reg.filter((r) => ringA2(r) < 0);
  if (outers.length === 0) return [];
  let mp: MP = outers.length === 1 ? polyOf(outers[0]) : (polygonClipping.union(polyOf(outers[0]), ...outers.slice(1).map(polyOf)) as MP);
  if (holes.length) mp = polygonClipping.difference(mp, ...holes.map((h) => polyOf(h))) as MP;
  return mp;
}

const snapRing = (r: Ring): Pt[] => {
  const out: Pt[] = [];
  for (const p of r.slice(0, -1)) {
    const q: Pt = [toMm(p[0]) / MM, toMm(p[1]) / MM];
    const last = out[out.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
  }
  while (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  return out;
};
function fromMP(mp: MP): Region {
  const out: Region = [];
  for (const poly of mp) poly.forEach((ring, k) => {
    const r = snapRing(ring as Ring);
    if (r.length < 3) return;
    const a = ringA2(r);
    if (a === 0) return;
    out.push(k === 0 ? (a > 0 ? r : r.reverse()) : a < 0 ? r : r.reverse());
  });
  return out;
}

export const regionOf = (ring: Pt[]): Region => (ringA2(ring) < 0 ? [ring.slice().reverse()] : [ring.slice()]);
/**
 * polygon-clipping can throw "Unable to complete output ring" on near-degenerate input. Retry once with every input
 * coordinate snapped to the grid (a movement under 0.5 mm), then once more nudged by 0.1 mm; if it still fails, rethrow.
 */
function robust<T>(run: (nudge: number) => T): T {
  try { return run(0); } catch (e1) {
    try { return run(1e-4); } catch { throw e1; }
  }
}
const nudged = (mp: MP, d: number): MP => (d === 0 ? mp : (mp.map((poly) => poly.map((ring) => ring.map(([x, y]) => [x + d, y + d * 0.7] as [number, number]))) as MP));
const snapMP = (mp: MP): MP => mp.map((poly) => poly.map((ring) => ring.map(([x, y]) => [toMm(x) / MM, toMm(y) / MM] as [number, number]))) as MP;
export const union = (a: Region, b: Region): Region => robust((d) => fromMP(polygonClipping.union(nudged(snapMP(toMP(a)), d), snapMP(toMP(b))) as MP));
export const intersect = (a: Region, b: Region): Region => robust((d) => fromMP(polygonClipping.intersection(nudged(snapMP(toMP(a)), d), snapMP(toMP(b))) as MP));
export const difference = (a: Region, b: Region): Region => robust((d) => fromMP(polygonClipping.difference(nudged(snapMP(toMP(a)), d), snapMP(toMP(b))) as MP));
export const unionAll = (rings: Pt[][]): Region => {
  if (rings.length === 0) return [];
  const uniq = [...new Map(rings.map((r) => [JSON.stringify(r), r])).values()]; // 20 identical floors cost one ring
  return fromMP((uniq.length === 1 ? polyOf(uniq[0]) : polygonClipping.union(polyOf(uniq[0]), ...uniq.slice(1).map(polyOf))) as MP);
};
/** Subtract several convex or simple polygons from one ring in a single sweep. */
export const subtractAll = (ring: Pt[], cuts: Pt[][]): Region =>
  fromMP((cuts.length ? polygonClipping.difference(polyOf(ring), ...cuts.map(polyOf)) : polyOf(ring)) as MP);

/** Twice the area in mm^2 (holes subtract). Exact integer. */
export const regionA2 = (reg: Region): number => reg.reduce((s, r) => s + ringA2(r), 0);
export const isEmpty = (reg: Region): boolean => regionA2(reg) <= 0;
/** Connected pieces (outer rings). Holes are not counted. */
export const components = (reg: Region): Pt[][] => reg.filter((r) => ringA2(r) > 0);
