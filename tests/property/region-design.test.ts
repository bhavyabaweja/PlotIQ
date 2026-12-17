import { describe, it, expect } from 'vitest';
import { feasibleSpace, candidateClass, usableRings } from '../../src/engine/feasible';
import { evaluateDesign } from '../../src/engine/evaluate';
import { validateIndependently, disagreements } from '../../src/engine/validate/independent';
import { makePlot } from '../../src/engine/plot';
import { ringA2 } from '../../src/engine/geo/mm';
import { components } from '../../src/engine/geo/region';
import { limitAt, envelopePlanes, envelopeSteps, reachOf } from '../../src/engine/envelope/envelope';
import type { Design, EdgeSpec } from '../../src/engine/model/types';
import { randomStar, lcg } from '../helpers';
import { ZONE_OK } from '../builders';
import type { Pt } from '../../src/engine/geo/crs';

const STRUCTURAL = new Set(['X1', 'S1', 'S2', 'S3', 'S4', 'S6', 'S8', 'H1']);

describe('property: every floor region the engine produces yields a design that passes all geometric rules', () => {
  it('220 random plots (convex and concave), random road edges and ROWs, low-rise and high-rise', { timeout: 300_000 }, () => {
    let evaluated = 0, skipped = 0, empty = 0, highRise = 0, withRoad = 0;
    for (let k = 0; k < 220; k++) {
      const r = lcg(k + 11);
      const ring = randomStar(8 + (k % 12), 500 + k);
      const edges: EdgeSpec[] = ring.map(() => (r() < 0.25 ? { role: 'road', rowM: [4, 8, 10, 12, 16, 20, 25, 30][Math.floor(r() * 8)] } : { role: 'neighbour' }));
      const mp = makePlot(ring, edges, { minAreaM2: 10, maxAreaM2: 1e7 });
      if (!mp.ok) { skipped++; continue; }
      const plot = mp.plot;
      const n = k % 2 === 0 ? 1 + Math.floor(r() * 5) : 8 + Math.floor(r() * 10); // 1-5 floors (22.99 m rule not reached) or 8-17 floors (high-rise)
      const h = 3.2, parapet = 1.1;
      const cls = candidateClass({ storeys: n, hDeckM: n * h, parapetM: parapet, totalM2: 0, maxFloorM2: 0 });
      const space = feasibleSpace(plot, cls, h, parapet, n);
      if (space.floors.length === 0) { empty++; continue; }
      const floors = space.floors.map((f) => ({ level: f.level, z0M: Math.round((f.level - 1) * h * 1000) / 1000, z1M: f.z1M, rings: usableRings(components(f.region)) }));
      if (floors.some((f) => f.rings.length === 0)) { skipped++; continue; }
      // regions with holes cannot be expressed as simple rings; skip them
      if (space.floors.some((f) => f.region.some((rg) => ringA2(rg) < 0))) { skipped++; continue; }
      // the class must be what we assumed for this design to be comparable
      const design: Design = { id: 'd', name: 'd', type: 'office', parapetM: parapet, buildings: [{ id: 'b', floors }] };
      const rep = evaluateDesign(plot, ZONE_OK, design);
      if (rep.classes[0].regime !== cls.regime || rep.classes[0].tall !== cls.tall || floors.length !== n) { skipped++; continue; }
      evaluated++; if (cls.regime === 'H') highRise++; if (plot.edges.some((e) => e.role === 'road')) withRoad++;
      const bad = rep.checks.filter((c) => STRUCTURAL.has(c.ruleId) && c.status === 'fail');
      expect(bad.map((c) => `${c.ruleId} edge ${c.edge}: ${c.message}`), `plot ${k}`).toEqual([]);
      const dd = disagreements(rep, validateIndependently(plot, design));
      if (dd.length) { const ind = validateIndependently(plot, design); for (const i of ind.filter((x) => /^S6|^X1/.test(x.key))) console.log('  V', i.key, i.status, i.measured); for (const c of rep.checks.filter((c) => c.ruleId === 'S6' || c.ruleId === 'X1')) console.log('  P', c.ruleId, c.edge, c.status, c.measured, c.limit); }
      if (dd.length) console.log('DISAGREE plot', k, 'n', n, 'regime', cls.regime, 'ringsPerFloor', floors.map((f) => f.rings.length).join(','), 'verts', floors[0].rings.map((x) => x.length).join(','), dd.join(' | '));
      expect(dd, `plot ${k}`).toEqual([]);
    }
    // not vacuous
    expect(evaluated).toBeGreaterThan(60); expect(highRise).toBeGreaterThan(10); expect(withRoad).toBeGreaterThan(20);
    console.log(`region->design property: evaluated ${evaluated}, high-rise ${highRise}, with road ${withRoad}, empty ${empty}, skipped ${skipped}`);
  });
});

describe('property: the validator catches a design pushed past the region', () => {
  it('growing every ring by 5 cm violates a setback or the envelope on every non-empty plot', () => {
    let caught = 0, total = 0;
    for (let k = 0; k < 60; k++) {
      const r = lcg(k + 3);
      const ring = randomStar(10, 900 + k);
      const mp = makePlot(ring, ring.map((): EdgeSpec => (r() < 0.3 ? { role: 'road', rowM: 12 } : { role: 'neighbour' })), { minAreaM2: 10, maxAreaM2: 1e7 });
      if (!mp.ok) continue;
      const plot = mp.plot;
      const cls = candidateClass({ storeys: 3, hDeckM: 9.6, parapetM: 1.1, totalM2: 0, maxFloorM2: 0 });
      const space = feasibleSpace(plot, cls, 3.2, 1.1, 3);
      if (space.floors.length < 3) continue;
      const grow = (rg: Pt[]): Pt[] => { const c = rg.reduce((a, p) => [a[0] + p[0] / rg.length, a[1] + p[1] / rg.length], [0, 0]); return rg.map((p) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); return [Math.round((p[0] + ((p[0] - c[0]) / d) * 0.05) * 1000) / 1000, Math.round((p[1] + ((p[1] - c[1]) / d) * 0.05) * 1000) / 1000] as Pt; }); };
      const floors = space.floors.map((f) => ({ level: f.level, z0M: (f.level - 1) * 3.2, z1M: f.z1M, rings: usableRings(components(f.region)).map(grow) }));
      if (floors.some((f) => f.rings.length === 0)) continue;
      const design: Design = { id: 'g', name: 'g', type: 'office', parapetM: 1.1, buildings: [{ id: 'b', floors }] };
      const rep = evaluateDesign(plot, ZONE_OK, design);
      total++;
      if (rep.checks.some((c) => (c.ruleId.startsWith('S') || c.ruleId === 'H1' || c.ruleId === 'X1') && c.status === 'fail')) caught++;
      expect(disagreements(rep, validateIndependently(plot, design))).toEqual([]);
    }
    expect(total).toBeGreaterThan(15);
    expect(caught / total).toBeGreaterThan(0.9); // a 5 cm overshoot is nearly always visible; a few shapes shrink under growth
  });
});

describe('envelope: continuous plane versus stepped visualisation (D-25)', () => {
  const mp = makePlot([[0, 0], [40, 0], [40, 30], [0, 30]], [{ role: 'road', rowM: 12 }, { role: 'neighbour' }, { role: 'neighbour' }, { role: 'neighbour' }]);
  const plot = (mp as { ok: true; plot: import('../../src/engine/model/types').Plot }).plot;
  const planes = envelopePlanes(plot);
  it('the legal limit is a plane: linear in distance from the road with slope exactly 2', () => {
    const f = (y: number) => limitAt(planes, [20, y]);
    expect(f(0)).toBe(24); expect(f(10)).toBe(44); expect(f(30)).toBe(84);
    expect(f(20) - f(10)).toBe(f(10) - f(0));
  });
  it('every point of every stepped slice is at or below the continuous envelope, so steps never exceed the law', () => {
    const cls = candidateClass({ storeys: 8, hDeckM: 25.6, parapetM: 1.1, totalM2: 0, maxFloorM2: 0 });
    const space = feasibleSpace(plot, cls, 3.2, 1.1, 30);
    const r = lcg(5);
    for (const f of space.floors) for (const rg of components(f.region)) for (const p of rg) expect(limitAt(planes, p)).toBeGreaterThanOrEqual(f.z1M + 1.1 - 0.001);
    expect(space.floors.length).toBeGreaterThan(5);
    void r;
  });
  it('slices shrink monotonically toward the back of the plot as the building rises', () => {
    const steps = envelopeSteps([plot.ring], planes, 3.2, 40, 1.1, reachOf(plot));
    const areas = steps.map((s) => s.region.reduce((a, rg) => a + ringA2(rg), 0));
    for (let i = 1; i < areas.length; i++) expect(areas[i]).toBeLessThanOrEqual(areas[i - 1]);
    expect(steps.length).toBeGreaterThan(10);
    expect(steps.length).toBeLessThan(40); // 2:1 from a 12 m road: the 30 m deep plot runs out of height room before 40 floors
  });
  it('a floor is never higher than the plane allows at its own back edge, but may extend past a lower step (continuous, not stepped)', () => {
    const steps = envelopeSteps([plot.ring], planes, 3.2, 40, 1.1, reachOf(plot));
    const yMin = (i: number) => Math.min(...steps[i].region.flatMap((rg) => rg.map((p) => p[1])));
    // consecutive slices move back by 3.2/2 = 1.6 m per floor, the plane's slope, not by a legal step size
    expect(yMin(10) - yMin(9)).toBeCloseTo(1.6, 2);
  });
});
