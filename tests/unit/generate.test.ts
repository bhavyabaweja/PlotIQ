import { describe, it, expect } from 'vitest';
import { generateDesigns, distinct, designDistance, MIN_FOOTPRINT_M2, type PlanOutcome } from '../../src/engine/generate/generate';
import { largestRect, rectInside, scaleAboutFront, slideToFront, rectRing } from '../../src/engine/generate/rect';
import { regionOf } from '../../src/engine/geo/region';
import { evaluateDesign } from '../../src/engine/evaluate';
import { validateIndependently, disagreements } from '../../src/engine/validate/independent';
import { makePlot } from '../../src/engine/plot';
import { plotOf, rect, NB, road, runBoth, pick, ZONE_OK } from '../builders';
import { SHAPES, randomStar, lcg } from '../helpers';
import type { Design, EdgeSpec, Plot } from '../../src/engine/model/types';
import type { Pt } from '../../src/engine/geo/crs';

const frame = { u: [1, 0] as Pt, n: [0, 1] as Pt };
const areaOf = (r: { x0: number; y0: number; x1: number; y1: number }) => (r.x1 - r.x0) * (r.y1 - r.y0);

describe('largest inscribed rectangle', () => {
  it('a rectangle region returns (almost) itself', () => {
    const r = largestRect(regionOf(rect(0, 0, 30, 20)), frame, 10)!;
    expect(areaOf(r)).toBeGreaterThan(0.95 * 600); expect(rectInside(r, frame, regionOf(rect(0, 0, 30, 20)))).toBe(true);
  });
  it('an L-shape: the largest rectangle is the 14 x 40 leg (560); requiring width 30 gives the 40 x 12 arm instead', () => {
    const L = regionOf(SHAPES.L);
    const free = largestRect(L, frame, 10)!; expect(areaOf(free)).toBeGreaterThan(0.9 * 560);
    const wide = largestRect(L, frame, 10, 30)!; expect(wide.x1 - wide.x0).toBeGreaterThanOrEqual(30); expect(areaOf(wide)).toBeLessThan(40 * 12 + 1);
    expect(rectInside(wide, frame, L)).toBe(true);
  });
  it('a rectangle can never poke into the notch of a U-shape', () => {
    const U = regionOf(SHAPES.U);
    const r = largestRect(U, frame, 10)!; expect(rectInside(r, frame, U)).toBe(true);
  });
  it('nothing fits: returns null; a region below the minimum area returns null', () => {
    expect(largestRect(regionOf(rect(0, 0, 4, 4)), frame, 60)).toBeNull();
  });
  it('slide to the front keeps the rectangle inside; scaling about the front midpoint stays inside the original', () => {
    const U = regionOf(SHAPES.U);
    const r = largestRect(U, frame, 10)!, s = slideToFront(r, frame, U);
    expect(rectInside(s, frame, U)).toBe(true); expect(s.y0).toBeLessThanOrEqual(r.y0 + 1e-9);
    const k = scaleAboutFront(s, 0.6);
    expect(k.y0).toBe(s.y0); expect(areaOf(k)).toBeCloseTo(0.36 * areaOf(s), 6); expect(rectInside(k, frame, U)).toBe(true);
  });
  it('rotated frame: the ring corners come back counter-clockwise on the mm grid', () => {
    const f = { u: [0.6, 0.8] as Pt, n: [-0.8, 0.6] as Pt };
    const ring = rectRing({ x0: 0, y0: 0, x1: 10, y1: 5 }, f);
    for (const p of ring) { expect(Math.round(p[0] * 1000)).toBeCloseTo(p[0] * 1000, 6); }
    const a2 = ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % 4][1] - ring[(i + 1) % 4][0] * p[1], 0);
    expect(a2 / 2).toBeCloseTo(50, 2);
  });
});

const std = plotOf(rect(0, 0, 60, 60), [road(16), NB, NB, NB]);
const A = (p: Plot) => p.a2 / 2e6;

function assertOutcomeIsSound(o: PlanOutcome, plot: Plot, type: Design['type'], label = '') {
  expect(o.theoretical.gfaM2, label).toBeCloseTo(7 * A(plot), 6);
  for (const g of o.designs) {
    const rep = evaluateDesign(plot, ZONE_OK, g.design);
    expect(rep.checks.filter((c) => c.status === 'fail').map((c) => c.ruleId), `${label} ${g.strategy}`).toEqual([]);
    expect(disagreements(rep, validateIndependently(plot, g.design)), `${label} ${g.strategy} validator`).toEqual([]);
    expect(rep.rollup, label).not.toBe('pass'); // zoning is only user-confirmed
    expect(g.metrics.gfaM2, label).toBeLessThanOrEqual(o.theoretical.gfaM2 + 1e-6);
    expect(g.metrics.gfaM2, `${label} floors add up`).toBeCloseTo(g.design.buildings[0].floors.reduce((s, f) => s + f.rings.reduce((a, r) => a + Math.abs(r.reduce((q, p, i) => q + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) / 2, 0), 0), 3);
    expect(g.limitedBy.length, label).toBeGreaterThan(0); expect(g.summary.length).toBeGreaterThan(20);
    expect(g.design.type).toBe(type);
  }
  expect(o.achievable.bestGfaM2).toBeCloseTo(Math.max(0, ...o.designs.map((g) => g.metrics.gfaM2)), 6);
  expect(o.explanation.length).toBeGreaterThan(0);
  if (o.designs.length === 2) expect(distinct(o.designs[0].metrics, o.designs[1].metrics), label).toBe(true);
  if (o.designs.length < 2) for (const a of o.attempts.filter((x) => !x.built)) expect(a.reasons.length, `${label} ${a.strategy} must explain itself`).toBeGreaterThan(0);
}

describe('generateDesigns: a plot that supports a tower', () => {
  const o = generateDesigns(std, ZONE_OK, 'condo');
  it('returns two verified designs, tallest first, that differ clearly in height, footprint, floor area and open space', () => {
    assertOutcomeIsSound(o, std, 'condo', 'std');
    expect(o.designs).toHaveLength(2);
    const [a, b] = o.designs.map((d) => d.metrics);
    expect(a.regime).toBe('H'); expect(b.regime).toBe('L');
    expect(a.topHeightM).toBeGreaterThan(2 * b.topHeightM);
    expect(Math.abs(a.footprintM2 - b.footprintM2)).toBeGreaterThan(0.3 * Math.max(a.footprintM2, b.footprintM2));
    expect(a.gfaM2).not.toBeCloseTo(b.gfaM2, -2); expect(a.openSpaceM2).not.toBeCloseTo(b.openSpaceM2, -2);
    expect(designDistance(a, b)).toBeGreaterThan(1);
  });
  it('shows the achievable floor area separately from the theoretical FAR allowance', () => {
    expect(o.theoretical).toEqual({ farMax: 7, gfaM2: 7 * 3600 });
    expect(o.achievable.bestGfaM2).toBeLessThanOrEqual(o.theoretical.gfaM2);
    expect(o.achievable.shareOfTheoretical).toBeCloseTo(o.achievable.bestGfaM2 / o.theoretical.gfaM2, 9);
    const low = o.designs.find((d) => d.metrics.regime === 'L')!;
    expect(low.metrics.gfaM2).toBeLessThan(0.5 * o.theoretical.gfaM2);
    expect(low.limitedBy.join(' ')).toMatch(/open-space|extra-large|buildable/);
    expect(o.explanation.join(' ')).toMatch(/FAR alone would allow 25200 m2/);
  });
  it('the tower carries its own high-rise checks; the low-rise design does not', () => {
    const t = o.designs[0].report.checks, l = o.designs[1].report.checks;
    for (const id of ['S9', 'S10', 'S18', 'S17']) { expect(pick(t, id), id).toBeDefined(); expect(pick(l, id), id).toBeUndefined(); }
    expect(pick(t, 'S18')!.status).toBe('pass'); expect(pick(t, 'S9')!.status).toBe('requires_verification');
  });
  it('is deterministic', () => {
    expect(JSON.stringify(generateDesigns(std, ZONE_OK, 'condo').designs.map((d) => d.design))).toBe(JSON.stringify(o.designs.map((d) => d.design)));
  });
});

describe('no high-rise is forced', () => {
  it('a road of ROW 8 m gives no 12 m frontage on a >= 10 m road: two distinct LOW-RISE designs and the reason', () => {
    const p = plotOf(rect(0, 0, 40, 30), [road(8), NB, NB, NB]);
    const o = generateDesigns(p, ZONE_OK, 'condo');
    assertOutcomeIsSound(o, p, 'condo', 'row8');
    expect(o.designs).toHaveLength(2); expect(o.designs.every((d) => d.metrics.regime === 'L' && d.metrics.deckHeightM < 23)).toBe(true);
    expect(o.attempts.find((a) => a.strategy === 'tower')!.reasons.join(' ')).toMatch(/S10/);
    expect(o.explanation.join(' ')).toMatch(/No high-rise was possible/);
  });
  it('a plot with no road side: tower impossible, two low-rise designs, and the missing road is named', () => {
    const p = plotOf(rect(0, 0, 60, 60));
    const o = generateDesigns(p, ZONE_OK, 'condo');
    assertOutcomeIsSound(o, p, 'condo', 'noroad');
    expect(o.designs.every((d) => d.metrics.regime === 'L')).toBe(true);
    expect(o.designs.every((d) => pick(d.report.checks, 'H1')!.status === 'requires_verification')).toBe(true);
  });
  it('the tower is built when the plot supports it, and only then (a wide 20 m road, same plot)', () => {
    const o = generateDesigns(plotOf(rect(0, 0, 80, 50), [road(20), NB, NB, NB]), ZONE_OK, 'office');
    expect(o.attempts.find((a) => a.strategy === 'tower')!.built).toBe(true);
  });
});

describe('infeasible and partly feasible plots explain their binding constraints', () => {
  it('a 10 m x 10 m plot: no design, and each strategy states why', () => {
    const p = plotOf(rect(0, 0, 10, 10), [road(12), NB, NB, NB]);
    const o = generateDesigns(p, ZONE_OK, 'condo');
    expect(o.designs).toHaveLength(0); expect(o.achievable.bestGfaM2).toBe(0);
    expect(o.attempts.every((a) => !a.built && a.reasons.length > 0)).toBe(true);
    expect(o.explanation.join(' ')).toMatch(/No feasible concept design/); expect(o.explanation.join(' ')).toMatch(/6 m clear of every plot edge/);
  });
  it('a hotel whose user denies both the station and the road test cannot be offered above 80 rooms: the gate (Z4) is named, nothing invalid is emitted', () => {
    const o = generateDesigns(std, ZONE_OK, 'hotel', { stationWithin500m: false, roadNetworkQualifies: false });
    for (const g of o.designs) expect(pick(g.report.checks, 'Z4')!.status).not.toBe('fail');
    const blocked = o.attempts.filter((a) => !a.built);
    expect(blocked.length).toBeGreaterThan(0);
    expect(blocked.some((a) => a.reasons.join(' ').includes('Z4'))).toBe(true);
  });
  it('a user who denies continuity to a second road blocks the tower (S10) and says so', () => {
    const o = generateDesigns(std, ZONE_OK, 'condo', { continuousToSecondRoad: false });
    expect(o.designs.every((d) => d.metrics.regime === 'L')).toBe(true);
    expect(o.attempts.find((a) => a.strategy === 'tower')!.reasons.join(' ')).toMatch(/S10 continuity/);
  });
  it('the minimum footprint is stated and respected', () => {
    for (const g of generateDesigns(std, ZONE_OK, 'office').designs) expect(g.metrics.footprintM2).toBeGreaterThanOrEqual(MIN_FOOTPRINT_M2);
  });
});

describe('deliberately invalid designs are caught by production AND the independent validator', () => {
  const o = generateDesigns(std, ZONE_OK, 'condo');
  const tower = o.designs[0].design, low = o.designs[1].design;
  const mapRings = (d: Design, f: (r: Pt[], level: number) => Pt[]): Design => ({ ...d, buildings: d.buildings.map((b) => ({ ...b, floors: b.floors.map((fl) => ({ ...fl, rings: fl.rings.map((r) => f(r, fl.level)) })) })) });
  const shift = (dx: number, dy: number) => (r: Pt[]): Pt[] => r.map(([x, y]) => [Math.round((x + dx) * 1000) / 1000, Math.round((y + dy) * 1000) / 1000]);
  const grow = (k: number) => (r: Pt[]): Pt[] => { const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cy = r.reduce((s, p) => s + p[1], 0) / r.length; return r.map(([x, y]) => [Math.round((cx + (x - cx) * k) * 1000) / 1000, Math.round((cy + (y - cy) * k) * 1000) / 1000]); };
  const fails = (d: Design) => runBoth(std, d).checks.filter((c) => c.status === 'fail').map((c) => c.ruleId);

  it('the generated designs themselves have no failures (control)', () => { expect(fails(tower)).toEqual([]); expect(fails(low)).toEqual([]); });
  it('tower moved to 3 m from the road: setback (S8), fire lane (S9) and frontage (S18) fail', () => {
    const minY = Math.min(...tower.buildings[0].floors[0].rings[0].map((p) => p[1]));
    const f = fails(mapRings(tower, shift(0, 3 - minY)));
    expect(f).toEqual(expect.arrayContaining(['S8', 'S9', 'S18']));
  });
  it('tower pushed so it leaves the plot: integrity (X1) fails', () => { expect(fails(mapRings(tower, shift(40, 0)))).toContain('X1'); });
  it('every floor 1.5 m taller: the 2:1 envelope (H1) fails', () => {
    const t: Design = { ...tower, buildings: tower.buildings.map((b) => ({ ...b, floors: b.floors.map((f) => ({ ...f, z0M: f.z0M + 1.5 * (f.level - 1), z1M: f.z1M + 1.5 * f.level })) })) };
    expect(fails(t)).toContain('H1');
  });
  it('footprint 25% larger on the low-rise design: open space fails', () => {
    const f = fails(mapRings(low, grow(1.25)));
    expect(f.some((id) => ['Z11', 'O1', 'O2', 'O4', 'O6', 'S6', 'S3', 'X1'].includes(id))).toBe(true);
  });
  it('a 5 cm overshoot of a setback is caught: tower moved to 5.95 m from the west boundary fails S8', () => {
    const minX = Math.min(...tower.buildings[0].floors[0].rings[0].map((p) => p[0]));
    expect(fails(mapRings(tower, shift(5.95 - minX, 0)))).toContain('S8');
    expect(fails(mapRings(tower, shift(6.05 - minX, 0)))).not.toContain('S8');
  });
  it('extra floors beyond the FAR: Z9 fails', () => {
    const b = tower.buildings[0], top = b.floors[b.floors.length - 1];
    const extra = Array.from({ length: 3 }, (_, k) => ({ ...top, level: top.level + k + 1, z0M: top.z1M + k * 3.2, z1M: top.z1M + (k + 1) * 3.2 }));
    const f = fails({ ...tower, buildings: [{ ...b, floors: [...b.floors, ...extra] }] });
    expect(f).toContain('Z9');
  });
  it('a ring that is not simple (a bow-tie) is rejected by integrity', () => {
    const bow = mapRings(low, () => [[10, 10], [30, 30], [30, 10], [10, 30]]);
    expect(evaluateDesign(std, ZONE_OK, bow).checks.find((c) => c.ruleId === 'X1')!.status).toBe('fail');
  });
});

describe('property: random plots always give sound outcomes', () => {
  it('60 random concave plots with random roads and types: every design is valid, every shortfall is explained', { timeout: 280_000 }, () => {
    const counts = [0, 0, 0]; let towers = 0;
    for (let k = 0; k < 60; k++) {
      const r = lcg(k + 77);
      const ring = randomStar(6 + (k % 7), 3000 + k);
      const edges: EdgeSpec[] = ring.map(() => (r() < 0.35 ? { role: 'road', rowM: [8, 10, 12, 16, 20, 25][Math.floor(r() * 6)] } : { role: 'neighbour' }));
      const mp = makePlot(ring, edges, { minAreaM2: 10, maxAreaM2: 1e7 });
      if (!mp.ok) continue;
      const type = (['condo', 'hotel', 'office'] as const)[k % 3];
      const o = generateDesigns(mp.plot, ZONE_OK, type);
      assertOutcomeIsSound(o, mp.plot, type, `plot ${k}`);
      counts[o.designs.length]++; if (o.designs.some((d) => d.metrics.regime === 'H')) towers++;
    }
    expect(counts[2]).toBeGreaterThan(10); // not vacuous: many plots yield a pair
    expect(counts[0] + counts[1]).toBeGreaterThan(0); // and some do not, so the explanation path is exercised
    expect(towers).toBeGreaterThan(3);
    console.log(`outcomes: 0 designs ${counts[0]}, 1 design ${counts[1]}, 2 designs ${counts[2]}, with tower ${towers}`);
  });
});
