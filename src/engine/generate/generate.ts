// Design generator (M5). Produces up to two genuinely different concept massings, each checked by the production
// evaluator AND the independent validator. If a strategy cannot be built, it says which rules block it; it never emits
// an invalid design to fill a slot. Not a maximiser: it picks a sensible footprint and height per strategy (D-32).
import type { Pt } from '../geo/crs';
import { a2ToM2 } from '../geo/mm';
import { evaluateDesign, type Report } from '../evaluate';
import { candidateClass, feasibleSpace, type FeasibleSpace } from '../feasible';
import { regionA2 } from '../geo/region';
import type { BuildingType, CheckResult, Design, Facts, Plot, ZoneState } from '../model/types';
import { inwardNormal } from '../plot';
import { FLOOR_HEIGHT_M, PARAPET_M } from '../rules/programme';
import { disagreements, validateIndependently } from '../validate/independent';
import { YA9 } from '../zone/ya9';
import { largestRect, rectRing, rectInside, scaleAboutFront, slideToFront, type Frame, type Rect } from './rect';

export type Strategy = 'tower' | 'garden' | 'wide';
export const STRATEGY_NAME: Record<Strategy, string> = { tower: 'Compact tower', garden: 'Garden mid-rise', wide: 'Wide low-rise' };
export const MIN_FOOTPRINT_M2 = 60;
const MAX_AUTO_FLOORS = 60;
const LOW_RISE_FLOORS = 4;
const GARDEN_FOOTPRINT_SHARE = 0.55;
const TOWER_MAX_ASPECT = 3;
/** Stay under the extra-large threshold on purpose when a low-rise strategy would otherwise reach it. */
const XL_GUARD_M2 = YA9.extraLargeM2 - 10;

export interface Metrics {
  floors: number; deckHeightM: number; topHeightM: number; footprintM2: number; gfaM2: number; far: number;
  openSpaceM2: number; openSpacePct: number; regime: 'L' | 'H'; fireLaneM2: number;
}
export interface GeneratedDesign { strategy: Strategy; design: Design; report: Report; metrics: Metrics; limitedBy: string[]; summary: string }
export interface Attempt { strategy: Strategy; built: boolean; reasons: string[]; note?: string }
export interface PlanOutcome {
  designs: GeneratedDesign[];
  /** Floor area the FAR alone would allow, shown beside what the plot can actually hold. */
  theoretical: { farMax: number; gfaM2: number };
  achievable: { bestGfaM2: number; shareOfTheoretical: number };
  attempts: Attempt[];
  /** Plain-language account: the trade-off between the two designs, or why fewer than two exist. */
  explanation: string[];
}

interface Ctx { plot: Plot; zone: ZoneState; type: BuildingType; facts: Facts; h: number; A: number; share: number; perimeter: number; hasRoad: boolean }
const r1 = (v: number) => Math.round(v * 10) / 10;

function framesOf(plot: Plot): { frame: Frame; edge: number; road: boolean }[] {
  const idx = plot.ring.map((_, i) => i);
  const len = (i: number) => Math.hypot(plot.ring[(i + 1) % plot.ring.length][0] - plot.ring[i][0], plot.ring[(i + 1) % plot.ring.length][1] - plot.ring[i][1]);
  const roads = idx.filter((i) => plot.edges[i].role === 'road').sort((a, b) => (plot.edges[b].rowM ?? 0) - (plot.edges[a].rowM ?? 0) || len(b) - len(a));
  const pick = roads.length ? roads.slice(0, 2) : [idx.sort((a, b) => len(b) - len(a))[0]];
  return pick.map((i) => {
    const a = plot.ring[i], b = plot.ring[(i + 1) % plot.ring.length], L = len(i);
    return { frame: { u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] as Pt, n: inwardNormal(plot, i) }, edge: i, road: plot.edges[i].role === 'road' };
  });
}

type Binding = 'region' | 'open-space' | 'far' | 'lane' | 'extra-large';
/** Largest scale k in (0,1] of a w0 x d0 rectangle that keeps the closed-form area rules satisfied. */
function maxScale(c: Ctx, n: number, w0: number, d0: number, regimeH: boolean): { k: number; binding: Binding } {
  const A = c.A, s = c.share;
  const fails = (k: number): Binding | null => {
    const w = k * w0, d = k * d0, a = w * d * 1.001; // 0.1% margin: the rectangle is snapped to the mm grid
    if (A - a < 0.045 * n * a || A - a < s * A || A - a < s * a) return 'open-space';
    if (n * a > 7 * A) return 'far';
    if (regimeH && A - a < 2 * (12 * (w + d) + 36 * Math.PI + 2)) return 'lane';
    if (!regimeH && (n * a > XL_GUARD_M2 || a > XL_GUARD_M2)) return 'extra-large';
    return null;
  };
  if (!fails(1)) return { k: 1, binding: 'region' };
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (fails(mid)) hi = mid; else lo = mid; }
  return { k: lo, binding: fails(Math.min(1, lo * 1.02 + 1e-6)) ?? 'open-space' };
}

const floorsOf = (rect: Rect, f: Frame, n: number, h: number, id = 'b1') => ({
  id,
  floors: Array.from({ length: n }, (_, k) => ({ level: k + 1, z0M: Math.round(k * h * 1000) / 1000, z1M: Math.round((k + 1) * h * 1000) / 1000, rings: [rectRing(rect, f)] })),
});

interface Built { rect: Rect; frame: Frame; n: number; binding: Binding; region: 'ok'; roadAligned: boolean; edge: number }

/** Best rectangle for n floors under the given regime: considers each frame, slides it to the road, caps the aspect for towers. */
function planMass(c: Ctx, strategy: Strategy, n: number, regimeH: boolean, why: string[], pre?: FeasibleSpace): Built | null {
  const cls = candidateClass({ storeys: n, hDeckM: n * c.h, parapetM: PARAPET_M, totalM2: 0, maxFloorM2: 0 });
  const forced = regimeH ? candidateClass({ storeys: n, hDeckM: Math.max(n * c.h, YA9.highRiseM), parapetM: PARAPET_M, totalM2: 0, maxFloorM2: 0 }) : cls;
  const space = pre ?? feasibleSpace(c.plot, forced, c.h, PARAPET_M, n);
  if (space.floors.length < n) {
    const mx = space.floors.length;
    if (regionA2(space.setbackRegion) <= 0) why.push(`${regimeH ? 'High-rise: 6 m clear of every plot edge (S8)' : 'Setbacks (S1-S6)'} leave no buildable ground on this plot.`);
    else why.push(`The 2:1 height limit (H1) allows at most ${mx} floor${mx === 1 ? '' : 's'} (${r1(mx * c.h)} m to the roof deck) where the setbacks leave ground; ${n} floors were wanted.`);
    return null;
  }
  const region = space.floors[n - 1].region;
  let best: Built | null = null, bestArea = 0, tooFar = 0;
  for (const fr of framesOf(c.plot)) {
    // S14: along a road the building must be wider than 1/8 of the perimeter, and within 20 m of the road
    const minW = c.hasRoad && fr.road ? c.perimeter / 8 + 0.2 : 0;
    let r = largestRect(region, fr.frame, MIN_FOOTPRINT_M2, minW);
    if (!r) continue;
    r = slideToFront(r, fr.frame, region);
    if (c.hasRoad && fr.road) {
      const a = c.plot.ring[fr.edge], frontDist = r.y0 - (a[0] * fr.frame.n[0] + a[1] * fr.frame.n[1]);
      if (frontDist > 19.9) { tooFar = Math.max(tooFar, frontDist); continue; } // S14: the part within 20 m of the road would be empty
    }
    let w = r.x1 - r.x0, d = r.y1 - r.y0;
    if (strategy === 'tower' && w / d > TOWER_MAX_ASPECT && TOWER_MAX_ASPECT * d >= c.perimeter / 8 + 0.1) { const xc = (r.x0 + r.x1) / 2; r = { ...r, x0: xc - (TOWER_MAX_ASPECT * d) / 2, x1: xc + (TOWER_MAX_ASPECT * d) / 2 }; w = r.x1 - r.x0; }
    if (strategy === 'tower' && d / w > TOWER_MAX_ASPECT) r = { ...r, y1: r.y0 + TOWER_MAX_ASPECT * w };
    if (!rectInside(r, fr.frame, region)) continue;
    const a = (r.x1 - r.x0) * (r.y1 - r.y0);
    if (a > bestArea) { bestArea = a; best = { rect: r, frame: fr.frame, n, binding: 'region', region: 'ok', roadAligned: fr.road, edge: fr.edge }; }
  }
  if (!best && tooFar > 0) { why.push(`At ${n} floors the 2:1 limit pushes the building ${r1(tooFar)} m back from the road, beyond the 20 m of the building-line rule (S14).`); return null; }
  if (!best) { why.push(`No ${MIN_FOOTPRINT_M2} m2 rectangle at least ${r1(c.hasRoad ? c.perimeter / 8 + 0.2 : 0)} m wide along the road fits inside the buildable ground at floor ${n} (setbacks and the 2:1 limit leave only slivers or narrow strips).`); return null; }
  return best;
}

function metricsOf(rep: Report, d: Design): Metrics {
  const f = rep.figures, deck = Math.max(...d.buildings[0].floors.map((x) => x.z1M));
  const lane = rep.checks.find((x) => x.ruleId === 'S17')?.measured ?? 0;
  return { floors: d.buildings[0].floors.length, deckHeightM: deck, topHeightM: deck + d.parapetM, footprintM2: f.coveredM2, gfaM2: f.grossM2, far: f.far, openSpaceM2: f.openActualM2, openSpacePct: (100 * f.openActualM2) / f.siteM2, regime: rep.classes[0].regime, fireLaneM2: lane };
}
const failsOf = (rep: Report) => rep.checks.filter((x) => x.status === 'fail');
const describeFail = (x: CheckResult) => `${x.ruleId}${x.part ? ' ' + x.part : ''}: ${x.message}`;
const NUMERIC_ONLY = new Set(['Z9', 'Z11', 'O1', 'O2', 'O3', 'O4', 'O6', 'Z12']);

/** Build and verify one candidate; shrinks a few times if only the area rules fail. */
function buildCandidate(c: Ctx, strategy: Strategy, m: Built, k0: number, regimeH: boolean, why: string[]): GeneratedDesign | null {
  let last: Report | null = null;
  for (const shrink of [1, 0.97, 0.94, 0.9, 0.85]) {
    const rect = scaleAboutFront(m.rect, Math.min(1, k0 * shrink));
    const w = rect.x1 - rect.x0, d = rect.y1 - rect.y0;
    if (w * d < MIN_FOOTPRINT_M2) { why.push(`The footprint allowed by open-space${regimeH ? ', fire-lane' : ''} rules is under ${MIN_FOOTPRINT_M2} m2.`); return null; }
    const design: Design = { id: `d-${strategy}`, name: STRATEGY_NAME[strategy], type: c.type, parapetM: PARAPET_M, buildings: [floorsOf(rect, m.frame, m.n, c.h)] };
    const rep = evaluateDesign(c.plot, c.zone, design, c.facts);
    last = rep;
    const fails = failsOf(rep);
    if (fails.length === 0) {
      const diff = disagreements(rep, validateIndependently(c.plot, design, undefined, c.facts));
      if (diff.length) { why.push(`Internal check: the independent validator disagreed (${diff[0]}); the design was discarded.`); return null; }
      if (rep.classes[0].regime !== (regimeH ? 'H' : 'L')) { why.push(`The building turned out ${rep.classes[0].regime === 'H' ? 'high-rise or extra-large' : 'low-rise'}, not the intended class; discarded.`); return null; }
      return { strategy, design, report: rep, metrics: metricsOf(rep, design), limitedBy: [], summary: '' };
    }
    if (!fails.every((x) => NUMERIC_ONLY.has(x.ruleId))) break; // shrinking cannot fix a plot-level failure
  }
  if (last) for (const f of failsOf(last).slice(0, 4)) why.push(describeFail(f));
  return null;
}

function towerAttempt(c: Ctx): { gd: GeneratedDesign | null; attempt: Attempt } {
  const why: string[] = [];
  const nMin = Math.ceil(YA9.highRiseM / c.h - 1e-9);
  const forced = candidateClass({ storeys: nMin, hDeckM: YA9.highRiseM, parapetM: PARAPET_M, totalM2: 0, maxFloorM2: 0 });
  const probe = feasibleSpace(c.plot, forced, c.h, PARAPET_M, MAX_AUTO_FLOORS);
  const nEnv = probe.floors.length;
  if (nEnv < nMin) {
    if (regionA2(probe.setbackRegion) <= 0) why.push('A high-rise or extra-large building must stay 6 m clear of every plot edge (S8); on this plot that leaves no buildable ground.');
    else why.push(`The 2:1 height limit (H1) allows at most ${nEnv} floor${nEnv === 1 ? '' : 's'} (${r1(nEnv * c.h)} m to the roof deck) where 6 m setbacks leave ground; a high-rise needs ${r1(YA9.highRiseM)} m.`);
    if (!c.hasRoad) why.push('No plot side is marked as a public road, so there is no road to measure the 2:1 limit from (H1) and no frontage for fire engines (S10).');
    return { gd: null, attempt: { strategy: 'tower', built: false, reasons: why } };
  }
  const options: { n: number; m: Built; k: number; binding: Binding; g: number }[] = [];
  // a handful of floor counts is enough for a concept: the lowest, the highest the envelope allows, and even steps between
  const ns = [...new Set(Array.from({ length: Math.min(8, nEnv - nMin + 1) }, (_, k) => nMin + Math.round((k * (nEnv - nMin)) / Math.max(1, Math.min(8, nEnv - nMin + 1) - 1))))];
  for (const n of ns) {
    const m = planMass(c, 'tower', n, true, [], probe);
    if (!m) continue;
    const w0 = m.rect.x1 - m.rect.x0, d0 = m.rect.y1 - m.rect.y0;
    const { k, binding } = maxScale(c, n, w0, d0, true);
    if (c.hasRoad && m.roadAligned && k * w0 < c.perimeter / 8 + 0.02) continue; // S14 needs a wide enough building line
    options.push({ n, m, k, binding, g: n * k * k * w0 * d0 });
  }
  if (!options.length) {
    why.push(`No tower footprint of at least ${MIN_FOOTPRINT_M2} m2 satisfies the open-space, fire-lane (6 m band, Z12) and building-line (S14: width over 1/8 of the perimeter) rules together.`);
    return { gd: null, attempt: { strategy: 'tower', built: false, reasons: why } };
  }
  options.sort((a, b) => b.g - a.g);
  for (const o of options.slice(0, 4)) {
    const gd = buildCandidate(c, 'tower', o.m, o.k, true, why);
    if (gd) {
      gd.limitedBy = limiters(c, gd, o.binding, o.n === nEnv ? `the 2:1 height limit caps the tower at ${nEnv} floors` : null);
      return { gd, attempt: { strategy: 'tower', built: true, reasons: [] } };
    }
  }
  return { gd: null, attempt: { strategy: 'tower', built: false, reasons: [...new Set(why)] } };
}

function lowAttempt(c: Ctx, strategy: 'garden' | 'wide'): { gd: GeneratedDesign | null; attempt: Attempt } {
  const why: string[] = [];
  const nGmax = Math.ceil(YA9.highRiseM / c.h - 1e-9) - 1; // most floors with the roof deck under 23 m
  let n = strategy === 'wide' ? LOW_RISE_FLOORS : nGmax;
  let m: Built | null = null;
  // the 2:1 limit may allow fewer floors than wanted: take the most it allows
  for (; n >= 1 && !m; n--) { const w: string[] = []; m = planMass(c, strategy, n, false, w); if (!m && n === (strategy === 'wide' ? LOW_RISE_FLOORS : nGmax)) why.push(...w); }
  n++;
  if (!m) return { gd: null, attempt: { strategy, built: false, reasons: [...new Set(why)] } };
  const w0 = m.rect.x1 - m.rect.x0, d0 = m.rect.y1 - m.rect.y0;
  const sc = maxScale(c, n, w0, d0, false);
  let k = sc.k, binding: Binding = sc.binding, note: string | null = null;
  if (strategy === 'garden') { const kg = Math.sqrt(GARDEN_FOOTPRINT_SHARE); if (kg < k) { k = kg; binding = 'region'; note = `footprint deliberately ${Math.round(GARDEN_FOOTPRINT_SHARE * 100)}% of the largest allowed, to leave more open space`; } }
  if (c.hasRoad && m.roadAligned && k * w0 < c.perimeter / 8 + 0.02) {
    why.push(`The building line along the road (S14) must exceed 1/8 of the plot perimeter (${r1(c.perimeter / 8)} m); the buildable rectangle is only ${r1(k * w0)} m wide.`);
    return { gd: null, attempt: { strategy, built: false, reasons: why } };
  }
  const gd = buildCandidate(c, strategy, m, k, false, why);
  if (!gd) return { gd: null, attempt: { strategy, built: false, reasons: [...new Set(why)] } };
  const extra: string[] = [];
  if (note) extra.push(note);
  if (strategy === 'wide') extra.push(`low-rise by choice: ${n} floors`);
  if (strategy === 'garden' && n < nGmax) extra.push(`the 2:1 height limit caps this at ${n} floors`);
  if (strategy === 'garden' && n === nGmax) extra.push(`kept to ${n} floors so the roof deck stays under 23 m (no high-rise regime)`);
  gd.limitedBy = limiters(c, gd, binding, null, extra);
  return { gd, attempt: { strategy, built: true, reasons: [] } };
}

const BINDING_TEXT: Record<Binding, string> = {
  region: 'the buildable ground left by setbacks and the 2:1 height limit',
  'open-space': 'open-space rules (OSR 4.5% of floor area, 30% or 10% of the site)',
  far: 'the FAR of 7',
  lane: 'the 6 m fire lane: it takes so much of the open space that planting could not reach 50% (Z12)',
  'extra-large': 'the 10,000 m2 extra-large threshold, deliberately avoided',
};
function limiters(c: Ctx, gd: GeneratedDesign, binding: Binding, heightNote: string | null, extra: string[] = []): string[] {
  const out = [...extra];
  if (heightNote) out.unshift(heightNote);
  if (!out.some((x) => x.startsWith('footprint deliberately'))) out.push(`footprint limited by ${BINDING_TEXT[binding]}`);
  void c; void gd;
  return out;
}

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(a, b, 1e-9);
/** How different two designs are: 0 = identical. Height, footprint, floor area and open space all count. */
export function designDistance(a: Metrics, b: Metrics): number { return rel(a.topHeightM, b.topHeightM) + rel(a.footprintM2, b.footprintM2) + rel(a.gfaM2, b.gfaM2) + rel(a.openSpaceM2, b.openSpaceM2); }
/** Distinct means a clear difference in height or footprint, so the pair is not two variations of one idea. */
export function distinct(a: Metrics, b: Metrics): boolean { return rel(a.topHeightM, b.topHeightM) >= 0.25 || rel(a.footprintM2, b.footprintM2) >= 0.3; }

export function generateDesigns(plot: Plot, zone: ZoneState, type: BuildingType, facts: Facts = {}): PlanOutcome {
  const A = a2ToM2(plot.a2);
  const per = plot.ring.reduce((s, p, i) => s + Math.hypot(plot.ring[(i + 1) % plot.ring.length][0] - p[0], plot.ring[(i + 1) % plot.ring.length][1] - p[1]), 0);
  const c: Ctx = { plot, zone, type, facts, h: FLOOR_HEIGHT_M[type], A, share: (type === 'office' ? YA9.openSpaceShare.nonResidentialPct : YA9.openSpaceShare.residentialPct) / 100, perimeter: per, hasRoad: plot.edges.some((e) => e.role === 'road') };
  const results = [towerAttempt(c), lowAttempt(c, 'garden'), lowAttempt(c, 'wide')];
  const built = results.filter((r) => r.gd).map((r) => r.gd!);
  // choose the most different distinct pair; with one built design, report it alone
  let chosen: GeneratedDesign[] = [];
  let bestScore = -1;
  for (let i = 0; i < built.length; i++) for (let j = i + 1; j < built.length; j++) {
    if (!distinct(built[i].metrics, built[j].metrics)) continue;
    const sc = designDistance(built[i].metrics, built[j].metrics);
    if (sc > bestScore) { bestScore = sc; chosen = [built[i], built[j]]; }
  }
  if (!chosen.length && built.length) chosen = [built.sort((a, b) => b.metrics.gfaM2 - a.metrics.gfaM2)[0]];
  chosen.sort((a, b) => b.metrics.topHeightM - a.metrics.topHeightM);
  const best = Math.max(0, ...chosen.map((g) => g.metrics.gfaM2));
  const theoretical = YA9.far.max * A;
  const explanation = explain(c, chosen, built, results.map((r) => r.attempt), theoretical);
  for (const g of chosen) g.summary = summarise(g, theoretical);
  return { designs: chosen, theoretical: { farMax: YA9.far.max, gfaM2: theoretical }, achievable: { bestGfaM2: best, shareOfTheoretical: theoretical ? best / theoretical : 0 }, attempts: results.map((r) => r.attempt), explanation };
}

function summarise(g: GeneratedDesign, theoretical: number): string {
  const m = g.metrics;
  return `${m.floors} floors, ${r1(m.deckHeightM)} m to the roof deck; footprint ${Math.round(m.footprintM2)} m2; floor area ${Math.round(m.gfaM2)} m2 (${Math.round((100 * m.gfaM2) / theoretical)}% of the ${Math.round(theoretical)} m2 the FAR alone would allow); open space ${Math.round(m.openSpaceM2)} m2 (${Math.round(m.openSpacePct)}% of the site).`;
}

function explain(c: Ctx, chosen: GeneratedDesign[], built: GeneratedDesign[], attempts: Attempt[], theoretical: number): string[] {
  const out: string[] = [];
  if (chosen.length === 2) {
    const [a, b] = chosen, A = a.metrics, B = b.metrics;
    out.push(`${a.design.name} against ${b.design.name}: ${r1(A.topHeightM)} m against ${r1(B.topHeightM)} m to the top, footprint ${Math.round(A.footprintM2)} m2 against ${Math.round(B.footprintM2)} m2, floor area ${Math.round(A.gfaM2)} m2 against ${Math.round(B.gfaM2)} m2, open space ${Math.round(A.openSpaceM2)} m2 against ${Math.round(B.openSpaceM2)} m2.`);
    if (!attempts.find((x) => x.strategy === 'tower')?.built) out.push(`No high-rise was possible, so both designs are low-rise: ${attempts.find((x) => x.strategy === 'tower')!.reasons[0] ?? ''}`);
  } else if (chosen.length === 1) {
    out.push(`Only one feasible design found, so only one is shown: ${chosen[0].design.name}.`);
    const others = attempts.filter((x) => x.strategy !== chosen[0].strategy);
    for (const o of others) out.push(`${STRATEGY_NAME[o.strategy]}: ${o.built ? 'feasible but too similar to the one shown (less than 25% different in height and less than 30% in footprint)' : o.reasons.join(' ')}`);
  } else {
    out.push('No feasible design found. The three strategies tried (tower, garden mid-rise, wide low-rise) all fail on this plot, so none is shown. This is not a proof that no design exists. Binding constraints:');
    for (const o of attempts) out.push(`${STRATEGY_NAME[o.strategy]}: ${o.reasons.join(' ') || 'no reason recorded'}`);
  }
  if (chosen.length) out.push(`The FAR alone would allow ${Math.round(theoretical)} m2 of floor area. The most these designs achieve is ${Math.round(Math.max(...chosen.map((g) => g.metrics.gfaM2)))} m2 (${Math.round((100 * Math.max(...chosen.map((g) => g.metrics.gfaM2))) / theoretical)}%). Why: ${[...new Set(chosen.flatMap((g) => g.limitedBy))].join('; ')}.`);
  void c; void built;
  return out;
}
