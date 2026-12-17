import type { Pt } from '../engine/geo/crs';
import { asokeFrame } from '../engine/geo/crs';
import type { EdgeSpec, Floor } from '../engine/model/types';
import type { SpaceView } from '../engine/plan';

const f = asokeFrame();
type FC = GeoJSON.FeatureCollection;
const ring = (r: Pt[]) => [...r, r[0]].map((p) => f.toLonLat(p));
const poly = (r: Pt[], props: GeoJSON.GeoJsonProperties = {}): GeoJSON.Feature => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [ring(r)] } });
const fc = (features: GeoJSON.Feature[]): FC => ({ type: 'FeatureCollection', features });
export const emptyFC = (): FC => fc([]);

const signed = (r: Pt[]) => r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2;
const inside = (p: Pt, r: Pt[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** A region is outer rings (counter-clockwise) plus holes (clockwise): pair each hole with the smallest outer ring around it. */
export function polygonsOf(region: Pt[][]): Pt[][][] {
  const outers = region.filter((r) => signed(r) > 0).map((r) => [r]);
  for (const h of region.filter((r) => signed(r) < 0)) {
    const host = outers.filter((o) => h.filter((p) => inside(p, o[0])).length * 2 >= h.length).sort((a, b) => signed(a[0]) - signed(b[0]))[0];
    if (host) host.push(h);
  }
  return outers;
}
const polyWithHoles = (rings: Pt[][], props: GeoJSON.GeoJsonProperties = {}): GeoJSON.Feature => ({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: rings.map(ring) } });
export const ringsFC = (region: Pt[][]): FC => fc(polygonsOf(region).map((p) => polyWithHoles(p)));
export const envelopeFC = (s: SpaceView): FC => fc(s.envelope.flatMap((e) => polygonsOf(e.rings).map((p) => polyWithHoles(p, { base: e.z0M, top: e.z1M }))));
/** One extrusion per floor, with a 12 cm gap so each slab reads as a separate floor. */
export function designFC(floors: Floor[], colors: [string, string]): FC {
  return fc(floors.flatMap((fl) => fl.rings.map((r) => poly(r, { base: fl.z0M + (fl.level > 1 ? 0.06 : 0), top: fl.z1M - 0.06, color: colors[fl.level % 2] }))));
}
export function edgesFC(ringLocal: Pt[], edges: EdgeSpec[]): FC {
  return fc(ringLocal.map((p, i) => ({ type: 'Feature', properties: { role: edges[i]?.role ?? 'neighbour' },
    geometry: { type: 'LineString', coordinates: [f.toLonLat(p), f.toLonLat(ringLocal[(i + 1) % ringLocal.length])] } })));
}
export const edgeMid = (ringLocal: Pt[], i: number): [number, number] => {
  const a = ringLocal[i], b = ringLocal[(i + 1) % ringLocal.length];
  return f.toLonLat([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
};
