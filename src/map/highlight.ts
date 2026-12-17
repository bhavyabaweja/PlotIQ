// Turns a selected checklist row into the geometry that rule restricts, drawn on the map (M7).
import { asokeFrame, type Pt } from '../engine/geo/crs';
import { difference, intersect, regionOf, unionAll } from '../engine/geo/region';
import type { CheckResult, Design, Plot } from '../engine/model/types';
import { polygonsOf } from './layerData';

const f = asokeFrame();
type FC = GeoJSON.FeatureCollection;
export type Boost = 'envelope' | 'lane' | null;
export interface Focus { fc: FC; boost: Boost; note: string }
const ll = (r: Pt[]) => [...r, r[0]].map((p) => f.toLonLat(p));
const fill = (region: Pt[][]): GeoJSON.Feature[] => polygonsOf(region).map((p) => ({ type: 'Feature', properties: { kind: 'fill' }, geometry: { type: 'Polygon', coordinates: p.map(ll) } }));
const line = (pts: Pt[]): GeoJSON.Feature => ({ type: 'Feature', properties: { kind: 'line' }, geometry: { type: 'LineString', coordinates: pts.map((p) => f.toLonLat(p)) } });
const outlines = (rings: Pt[][]): GeoJSON.Feature[] => rings.map((r) => line([...r, r[0]]));

const SETBACK_IDS = new Set(['S1', 'S2', 'S3', 'S4', 'S6', 'S8', 'O7']);
const HEIGHT_IDS = new Set(['H1', 'H5', 'H6', 'H8', 'S12']);
const LANE_IDS = new Set(['S9', 'S17', 'Z12', 'O8']);
const OPEN_IDS = new Set(['Z11', 'O1', 'O2', 'O3', 'O4', 'O5', 'O6']);

/** Strip of depth d inside the plot along edge i. */
function edgeStrip(plot: Plot, i: number, d: number): Pt[][] {
  const a = plot.ring[i], b = plot.ring[(i + 1) % plot.ring.length];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Pt = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  const rect: Pt[] = [a, b, [b[0] + n[0] * d, b[1] + n[1] * d], [a[0] + n[0] * d, a[1] + n[1] * d]];
  return intersect(regionOf(plot.ring), regionOf(rect));
}
const edgeLine = (plot: Plot, i: number): Pt[] => [plot.ring[i], plot.ring[(i + 1) % plot.ring.length]];

export function focusFor(c: CheckResult, plot: Plot, design: Design, lane: Pt[][]): Focus | null {
  const rings = design.buildings.flatMap((b) => b.floors.flatMap((fl) => fl.rings));
  const roads = plot.edges.map((e, i) => (e.role === 'road' ? i : -1)).filter((i) => i >= 0);
  const id = c.ruleId;
  if (SETBACK_IDS.has(id) && c.edge !== undefined) {
    const d = c.limit ?? 0;
    return { fc: { type: 'FeatureCollection', features: [...fill(edgeStrip(plot, c.edge, d)), line(edgeLine(plot, c.edge))] }, boost: null, note: `Side ${c.edge + 1}: ${d.toFixed(2)} m strip that must stay clear` };
  }
  if (HEIGHT_IDS.has(id)) return { fc: { type: 'FeatureCollection', features: outlines(rings.slice(-1)) }, boost: 'envelope', note: 'The indigo volume is the 2:1 height limit' };
  if (LANE_IDS.has(id)) return { fc: { type: 'FeatureCollection', features: [...fill(lane), ...outlines(rings.slice(-1))] }, boost: 'lane', note: lane.length ? 'The amber band is the 6 m fire lane' : 'No fire lane: this design is not a high-rise' };
  if (id === 'S14') return { fc: { type: 'FeatureCollection', features: roads.flatMap((i) => [...fill(edgeStrip(plot, i, 20)), line(edgeLine(plot, i))]) }, boost: null, note: 'Within 20 m of the road: the building must fill more than 1/8 of the perimeter here' };
  if (id === 'S10' || id === 'S18' || id === 'S13') return { fc: { type: 'FeatureCollection', features: [...roads.map((i) => line(edgeLine(plot, i))), ...fill(lane)] }, boost: null, note: roads.length ? 'Road side(s) and the fire lane' : 'No road side marked' };
  if (OPEN_IDS.has(id) || id === 'Z9') {
    const open = difference(regionOf(plot.ring), unionAll(rings));
    return { fc: { type: 'FeatureCollection', features: [...fill(open), ...outlines(unionAll(rings).filter((r) => r.length > 2))] }, boost: null, note: id === 'Z9' ? 'Outline: the building footprint (floor area is the sum of all floors)' : 'Light fill: open ground, with no roof or cover' };
  }
  return { fc: { type: 'FeatureCollection', features: outlines(rings.slice(-1)) }, boost: null, note: 'Outline of the design' };
}
