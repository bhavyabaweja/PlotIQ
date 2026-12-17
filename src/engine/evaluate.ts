// Production evaluator: Clipper2 booleans on integer millimetres plus exact distance and linear tests.
// Independent of any UI. Every CheckResult carries a ruleId from docs/REGULATORY_MATRIX.md and its citation.
import { pointSegDist, ringBoundaryToSegDist } from './geo/exact';
import { a2ToM2, CONTAIN_TOL_M, EPS_M, geqScaled, OVERLAP_TOL_M2, ringA2 } from './geo/mm';
import { validatePlot } from './geo/polygon';
import { difference, intersect, regionA2, regionOf, unionAll } from './geo/region';
import { limitAt, envelopePlanes } from './envelope/envelope';
import type { BuildingClass, CheckResult, Design, Facts, Plot, Status, ZoneState } from './model/types';
import { m4Checks } from './rules/m4';
import { classifyDesign } from './rules/classify';
import { cite, NOT_MODELLED, PENDING } from './rules/registry';
import { edgeRequirements } from './rules/setbacks';
import { YA9 } from './zone/ya9';

export const HEIGHT_EPS_M = 0.001;

export interface Figures {
  siteM2: number; grossM2: number; far: number; farMax: number;
  coveredM2: number; openActualM2: number; openRequiredM2: number;
  openBindingTerm: 'OSR' | 'share-of-site' | 'share-of-largest-floor';
  largestFloorM2: number; floorCount: number;
}
export interface Report {
  designId: string;
  checks: CheckResult[];
  figures: Figures;
  classes: BuildingClass[];
  rollup: Status;
  /** Matrix rule IDs that exist but were not assessed in this version. Never shown as passed. */
  notAssessed: string[];
}

const mk = (ruleId: string, status: Status, message: string, extra: Partial<CheckResult> = {}): CheckResult => {
  const m = cite(ruleId);
  return { ruleId, title: m.title, status, message, citation: m.source, ...extra };
};
const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** How far the part of `ring` outside the plot reaches (m): the farthest vertex of the outside pieces from the plot boundary. 0 when inside. */
function reachOutsideM(ring: Plot['ring'], plot: Plot, plotRegion: ReturnType<typeof regionOf>): number {
  let reach = 0;
  for (const piece of difference(regionOf(ring), plotRegion)) for (const v of piece) {
    let d = Infinity;
    for (let i = 0; i < plot.ring.length; i++) d = Math.min(d, pointSegDist(v, plot.ring[i], plot.ring[(i + 1) % plot.ring.length]));
    reach = Math.max(reach, d);
  }
  return reach;
}

export function evaluateDesign(plot: Plot, zone: ZoneState, design: Design, facts: Facts = {}): Report {
  const checks: CheckResult[] = [];
  const classes = classifyDesign(design);
  const plotRegion = regionOf(plot.ring);
  const A2 = plot.a2;
  const allRings = design.buildings.flatMap((b) => b.floors.flatMap((f) => f.rings));

  // ---- X1 geometry integrity
  const problems: string[] = [];
  for (const b of design.buildings) {
    const levels = new Set<number>();
    for (const f of b.floors) {
      if (levels.has(f.level)) problems.push(`building ${b.id}: level ${f.level} appears twice`);
      levels.add(f.level);
      if (!(f.z1M > f.z0M) || f.z0M < 0) problems.push(`building ${b.id} level ${f.level}: slab heights must satisfy 0 <= z0 < z1`);
      let sum = 0;
      for (const r of f.rings) {
        const v = validatePlot(r, { minAreaM2: 0.01, maxAreaM2: 1e9 });
        if (!v.ok) problems.push(`building ${b.id} level ${f.level}: ring invalid (${v.issues.join(', ')})`);
        sum += Math.abs(ringA2(r));
        const reach = reachOutsideM(r, plot, plotRegion);
        if (reach > CONTAIN_TOL_M) problems.push(`building ${b.id} level ${f.level}: part of the floor lies ${round3(reach)} m outside the plot`);
      }
      for (let i = 0; i < f.rings.length; i++) for (let j = i + 1; j < f.rings.length; j++)
        if (a2ToM2(regionA2(intersect(regionOf(f.rings[i]), regionOf(f.rings[j])))) > OVERLAP_TOL_M2) problems.push(`building ${b.id} level ${f.level}: rings overlap each other`);
    }
  }
  checks.push(problems.length
    ? mk('X1', 'fail', problems.slice(0, 5).join('; '))
    : mk('X1', 'pass', `${allRings.length} floor polygons are simple, inside the plot and do not overlap`));

  // ---- areas (exact integers: twice the mm^2)
  let G2 = 0, F2 = 0, floorCount = 0;
  for (const b of design.buildings) for (const f of b.floors) {
    const fa = f.rings.reduce((s, r) => s + Math.abs(ringA2(r)), 0);
    G2 += fa; F2 = Math.max(F2, fa); floorCount++;
  }
  const covered = intersect(unionAll(allRings), plotRegion);
  const C2 = regionA2(covered);
  const O2 = A2 - C2;
  checks.push(mk('X2', 'pass', `total floor area ${a2ToM2(G2).toFixed(3)} m2 is the sum of ${floorCount} floors`));

  // ---- Z9 FAR (all modelled floors count; D-2)
  const farOk = geqScaled(A2, YA9.far.max, G2, 1);
  const farVal = A2 > 0 ? G2 / A2 : 0;
  checks.push(mk('Z9', farOk ? 'pass' : 'fail', `FAR ${farVal.toFixed(4)} against a maximum of ${YA9.far.max}. All modelled floors are counted (assumption D-2); bonuses excluded.`, { measured: round3(a2ToM2(G2)), limit: round3(a2ToM2(A2) * YA9.far.max), unit: 'm2 floor area' }));

  // ---- open space
  const residential = design.type === 'condo' || design.type === 'hotel'; // hotel read as residential (matrix interpretation)
  const share = residential ? YA9.openSpaceShare.residentialPct : YA9.openSpaceShare.nonResidentialPct;
  const osrOk = geqScaled(O2, 1000, G2, YA9.osrPerMille.min);
  const siteOk = geqScaled(O2, 100, A2, share);
  const floorOk = geqScaled(O2, 100, F2, share);
  const reqOsr = (G2 * YA9.osrPerMille.min) / 1000, reqSite = (A2 * share) / 100, reqFloor = (F2 * share) / 100;
  const req2 = Math.max(reqOsr, reqSite, reqFloor);
  const bindingTerm: Figures['openBindingTerm'] = req2 === reqOsr ? 'OSR' : req2 === reqSite ? 'share-of-site' : 'share-of-largest-floor';
  const m2 = (a2: number) => round3(a2ToM2(a2));
  checks.push(mk('Z11', osrOk ? 'pass' : 'fail', `open space ${m2(O2)} m2 against ${m2(reqOsr)} m2 required (4.5% of ${m2(G2)} m2 floor area)`, { measured: m2(O2), limit: m2(reqOsr), unit: 'm2' }));
  if (residential) {
    checks.push(mk('O1', siteOk ? 'pass' : 'fail', `open space ${m2(O2)} m2 against ${m2(reqSite)} m2 (30% of the ${m2(A2)} m2 site)`, { measured: m2(O2), limit: m2(reqSite), unit: 'm2' }));
    checks.push(mk('O2', floorOk ? 'pass' : 'fail', `open space ${m2(O2)} m2 against ${m2(reqFloor)} m2 (30% of the largest floor, ${m2(F2)} m2)`, { measured: m2(O2), limit: m2(reqFloor), unit: 'm2' }));
  } else {
    const ok = siteOk && floorOk;
    checks.push(mk('O3', ok ? 'pass' : 'fail', `open space ${m2(O2)} m2 against ${m2(Math.max(reqSite, reqFloor))} m2 (10% of the site or of the largest floor, whichever is larger)`, { measured: m2(O2), limit: m2(Math.max(reqSite, reqFloor)), unit: 'm2' }));
  }
  const allOpenOk = osrOk && siteOk && floorOk;
  checks.push(mk('O4', allOpenOk ? 'pass' : 'fail', `required open space ${m2(req2)} m2, set by ${bindingTerm}; actual ${m2(O2)} m2`, { measured: m2(O2), limit: m2(req2), unit: 'm2' }));
  checks.push(mk('O6', allOpenOk ? 'pass' : 'fail', `covered area ${m2(C2)} m2 (union of every floor, including overhangs) against a maximum of ${m2(A2 - Math.ceil(req2))} m2`, { measured: m2(C2), limit: m2(A2 - Math.ceil(req2)), unit: 'm2' }));
  checks.push(mk('O8', 'requires_verification', `A massing model does not design planting. At least ${m2(Math.ceil(O2 / 2))} m2 (50% of the ${m2(O2)} m2 actual open space, the stricter reading) must be permeable and planted; paved fire lane, drives and parking reduce what is available.`, { measured: m2(Math.ceil(O2 / 2)), unit: 'm2 to plant' }));

  // ---- setbacks by whole-building class (review point 1)
  for (const b of design.buildings) {
    const cls = classes.find((c) => c.buildingId === b.id)!;
    const reqs = edgeRequirements(plot, cls);
    if (cls.regime === 'L') checks.push(mk('S8', 'not_applicable', `building ${b.id} is ${cls.hDeckM.toFixed(2)} m to the roof deck and ${a2ToM2(cls.totalA2).toFixed(0)} m2, so it is neither high-rise nor extra-large`, { buildingId: b.id }));
    for (const r of reqs) {
      const a = plot.ring[r.edge], c = plot.ring[(r.edge + 1) % plot.ring.length];
      let dMin = Infinity;
      for (const f of b.floors) for (const ring of f.rings) dMin = Math.min(dMin, ringBoundaryToSegDist(ring, a, c));
      const label = `edge ${r.edge + 1} (${r.role})`;
      if (r.distM === 0) { checks.push(mk(r.ruleId, 'not_applicable', `${label}: no setback required by the modelled rules`, { edge: r.edge, buildingId: b.id })); continue; }
      const ok = dMin >= r.distM - EPS_M;
      const why = r.terms.map((t) => `${t.ruleId} ${t.distM.toFixed(2)} m`).join(', ');
      checks.push(mk(r.ruleId, ok ? 'pass' : 'fail', `${label}: nearest building part ${round3(dMin)} m, required ${round3(r.distM)} m (terms: ${why}). Applied to every floor of building ${b.id} using its whole-building class.`, { measured: round3(dMin), limit: round3(r.distM), unit: 'm', edge: r.edge, buildingId: b.id }));
    }
  }

  // ---- H1 height envelope (continuous plane, exact at vertices)
  const planes = envelopePlanes(plot);
  if (planes.length === 0) checks.push(mk('H1', 'requires_verification', 'no plot edge is tagged as a public road, so the 2:1 limit has no road to measure from'));
  else for (const b of design.buildings) {
    let worst = Infinity, where = '';
    for (const f of b.floors) for (const ring of f.rings) for (const v of ring) {
      const slack = limitAt(planes, v) - (f.z1M + design.parapetM);
      if (slack < worst) { worst = slack; where = `level ${f.level}`; }
    }
    checks.push(mk('H1', worst >= -HEIGHT_EPS_M ? 'pass' : 'fail', `building ${b.id}: tightest point is ${round3(worst)} m ${worst >= 0 ? 'below' : 'above'} the 2:1 limit, at ${where} (parapet ${design.parapetM} m counted). Limit is the minimum over ${planes.length} road edge(s).`, { measured: round3(worst), limit: 0, unit: 'm slack', buildingId: b.id }));
  }
  checks.push(mk('H8', planes.length > 1 ? 'requires_verification' : 'not_applicable', planes.length > 1 ? 'more than one road edge: the stricter (minimum) limit is used; the wider-road permissions of MR 55 ข้อ ๔๕-๔๖ are not applied' : 'single road edge'));

  // ---- M4 rules (use gates, fire lane, frontage, EIA, permeable capacity)
  const m4 = m4Checks({ plot, zone, design, facts, classes, A2, G2, O2 });
  checks.push(...m4.checks);

  // ---- zoning label: user-confirmed, never verified
  checks.push(mk('Z2', 'requires_verification', zone.confirmation === 'user-confirmed' ? `zone ย.9${zone.subArea ? ` (${zone.subArea})` : ''} confirmed by the user; not independently verified by this tool` : 'zone ย.9 is assumed and has not been confirmed by the user'));

  const anyFail = checks.some((c) => c.status === 'fail');
  const anyRv = checks.some((c) => c.status === 'requires_verification');
  const rollup: Status = anyFail ? 'fail' : anyRv ? 'requires_verification' : 'pass';
  return {
    designId: design.id, checks, classes, rollup,
    notAssessed: [...Object.keys(PENDING), ...NOT_MODELLED],
    figures: {
      siteM2: a2ToM2(A2), grossM2: a2ToM2(G2), far: farVal, farMax: YA9.far.max, coveredM2: a2ToM2(C2), openActualM2: a2ToM2(O2),
      openRequiredM2: a2ToM2(req2), openBindingTerm: bindingTerm, largestFloorM2: a2ToM2(F2), floorCount,
    },
  };
}

/** Banner wording. Never says compliant, legal, approved or verified. */
export function bannerText(r: Report): string {
  const fails = r.checks.filter((c) => c.status === 'fail').length;
  const rv = r.checks.filter((c) => c.status === 'requires_verification').length;
  if (fails > 0) return `Does not satisfy ${fails} modelled rule${fails > 1 ? 's' : ''}.`;
  return `No modelled rule is violated. ${rv} item${rv === 1 ? '' : 's'} require verification and ${r.notAssessed.length} rules are not assessed yet.`;
}
