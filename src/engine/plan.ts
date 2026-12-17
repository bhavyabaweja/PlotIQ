// One pure function the Web Worker runs: plot + inputs in, designs + drawable layers out (M6).
// Everything returned is plain data (structured-cloneable) in local metres.
import type { Pt } from './geo/crs';
import { difference, regionOf, type Region } from './geo/region';
import { candidateClass, feasibleSpace, MIN_FLOOR_RING_M2 } from './feasible';
import { ringA2 } from './geo/mm';
import { makePlot, type PlotIssue } from './plot';
import { FLOOR_HEIGHT_M, PARAPET_M } from './rules/programme';
import { generateDesigns, type PlanOutcome } from './generate/generate';
import type { BuildingType, EdgeSpec, Facts, Plot, ZoneState } from './model/types';
import { YA9 } from './zone/ya9';
import { band } from './rules/access';

export interface PlanRequest { id: number; ring: Pt[]; edges: EdgeSpec[]; type: BuildingType; zone: ZoneState; facts: Facts }
export interface EnvelopeSlice { level: number; z0M: number; z1M: number; rings: Pt[][] }
/** What the setbacks and the 2:1 limit leave for one building class. */
export interface SpaceView {
  regime: 'L' | 'H';
  label: string;
  setbackStrips: Pt[][];
  buildable: Pt[][];
  envelope: EnvelopeSlice[];
  maxFloors: number;
  edgeNeeds: { edge: number; distM: number; ruleId: string; note: string }[];
  buildableM2: number;
}
export type PlanResponse =
  | { id: number; ok: false; issues: PlotIssue[]; ms: number; error?: string }
  | { id: number; ok: true; plot: Plot; outcome: PlanOutcome; spaces: { L: SpaceView; H: SpaceView }; lanes: Record<string, Pt[][]>; ms: number };

/** Net area of a region: outer rings (counter-clockwise) minus holes (clockwise). */
const area = (rs: Pt[][]) => rs.reduce((s, r) => s + r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2, 0);
/** Drop slivers but keep holes: a courtyard in the buildable ground must stay a hole when drawn. */
const keep = (reg: Region): Pt[][] => reg.filter((r) => Math.abs(ringA2(r)) >= (ringA2(r) > 0 ? MIN_FLOOR_RING_M2 : 0.5) * 2e6);

function spaceView(plot: Plot, type: BuildingType, regime: 'L' | 'H'): SpaceView {
  const h = FLOOR_HEIGHT_M[type];
  const nHigh = Math.ceil(YA9.highRiseM / h - 1e-9);
  const storeys = regime === 'H' ? nHigh : nHigh - 1;
  const cls = candidateClass({ storeys, hDeckM: regime === 'H' ? Math.max(storeys * h, YA9.highRiseM) : storeys * h, parapetM: PARAPET_M, totalM2: 0, maxFloorM2: 0 });
  const maxFloors = regime === 'H' ? 60 : storeys;
  const sp = feasibleSpace(plot, cls, h, PARAPET_M, maxFloors);
  const strips: Region = difference(regionOf(plot.ring), sp.setbackRegion);
  const buildable = keep(sp.setbackRegion);
  return {
    regime,
    label: regime === 'H' ? 'high-rise rules (6 m clear of every edge)' : 'under-23 m rules',
    setbackStrips: keep(strips), buildable,
    envelope: sp.floors.map((f) => ({ level: f.level, z0M: Math.round((f.level - 1) * h * 1000) / 1000, z1M: f.z1M, rings: keep(f.region) })).filter((s) => s.rings.length),
    maxFloors: sp.floors.length,
    edgeNeeds: sp.requirements.map((r) => { const t = r.terms.reduce((a, b) => (b.distM > a.distM ? b : a)); return { edge: r.edge, distM: r.distM, ruleId: t.ruleId, note: t.note }; }),
    buildableM2: area(buildable),
  };
}

export function computePlan(req: PlanRequest): PlanResponse {
  const t0 = Date.now();
  const mp = makePlot(req.ring, req.edges);
  if (!mp.ok) return { id: req.id, ok: false, issues: mp.issues, ms: Date.now() - t0 };
  const plot = mp.plot;
  const outcome = generateDesigns(plot, req.zone, req.type, req.facts);
  const lanes: Record<string, Pt[][]> = {};
  for (const g of outcome.designs) if (g.metrics.regime === 'H') lanes[g.design.id] = band(plot, g.design.buildings[0].floors.flatMap((f) => f.rings));
  return { id: req.id, ok: true, plot, outcome, spaces: { L: spaceView(plot, req.type, 'L'), H: spaceView(plot, req.type, 'H') }, lanes, ms: Date.now() - t0 };
}
