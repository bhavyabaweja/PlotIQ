import { describe, it, expect } from 'vitest';
import { computePlan } from '../../src/engine/plan';
import { carryEdges, defaultEdges } from '../../src/state/plotState';
import { designFC, edgesFC, envelopeFC, polygonsOf, ringsFC } from '../../src/map/layerData';
import { evaluateDesign } from '../../src/engine/evaluate';
import { rect, NB, road, ZONE_OK } from '../builders';
import type { EdgeSpec } from '../../src/engine/model/types';

const req = (ring: [number, number][], edges: EdgeSpec[], type: 'condo' | 'hotel' | 'office' = 'condo') => ({ id: 7, ring, edges, type, zone: ZONE_OK, facts: {} });
const R = rect(0, 0, 60, 60);

describe('computePlan (what the worker runs)', () => {
  const r = computePlan(req(R, [road(16), NB, NB, NB]));
  it('answers with the request id and is structured-cloneable plain data', () => {
    expect(r.id).toBe(7); expect(r.ok).toBe(true);
    expect(() => structuredClone(r)).not.toThrow();
  });
  it('returns designs, setback strips, buildable ground, envelope and a lane for the tower only', () => {
    if (!r.ok) throw new Error('not ok');
    expect(r.outcome.designs.length).toBe(2);
    const tower = r.outcome.designs.find((d) => d.metrics.regime === 'H')!, low = r.outcome.designs.find((d) => d.metrics.regime === 'L')!;
    expect(r.lanes[tower.design.id].length).toBeGreaterThan(0); expect(r.lanes[low.design.id]).toBeUndefined();
    expect(r.spaces.H.buildable.length).toBeGreaterThan(0); expect(r.spaces.H.envelope.length).toBeGreaterThan(10);
    expect(r.spaces.L.envelope.length).toBeLessThanOrEqual(7);
  });
  it('strips + buildable ground add up to the plot (setbacks are what is removed)', () => {
    if (!r.ok) throw new Error('not ok');
    const A = (rs: [number, number][][]) => rs.reduce((s, q) => s + q.reduce((a, p, i) => a + p[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * p[1], 0) / 2, 0);
    for (const k of ['L', 'H'] as const) expect(A(r.spaces[k].setbackStrips) + A(r.spaces[k].buildable)).toBeCloseTo(3600, 0);
    expect(A(r.spaces.H.buildable)).toBeLessThan(A(r.spaces.L.buildable)); // 6 m on every side leaves less than 2-3 m
  });
  it('the envelope slices stack from the ground to the roof deck of the tallest floor the plane allows', () => {
    if (!r.ok) throw new Error('not ok');
    const e = r.spaces.H.envelope;
    expect(e[0].z0M).toBe(0); for (let i = 1; i < e.length; i++) expect(e[i].z0M).toBeCloseTo(e[i - 1].z1M, 6);
  });
  it('a displayed design re-evaluates to exactly the numbers shown', () => {
    if (!r.ok) throw new Error('not ok');
    for (const g of r.outcome.designs) { const rep = evaluateDesign(r.plot, ZONE_OK, g.design); expect(rep.figures.grossM2).toBeCloseTo(g.metrics.gfaM2, 6); expect(rep.checks.some((c) => c.status === 'fail')).toBe(false); }
  });
  it('reports the plot problem instead of throwing: missing ROW, self-crossing boundary, too small', () => {
    expect(computePlan(req(R, [{ role: 'road' }, NB, NB, NB]))).toMatchObject({ ok: false, issues: ['road-needs-row'] });
    expect(computePlan(req([[0, 0], [30, 30], [30, 0], [0, 30]], [NB, NB, NB, NB]))).toMatchObject({ ok: false });
    expect(computePlan(req(rect(0, 0, 5, 5), [road(16), NB, NB, NB]))).toMatchObject({ ok: false, issues: ['too-small'] });
  });
  it('a clockwise ring gives the same designs (the plot is normalised)', () => {
    const cw = computePlan(req([...R].reverse() as [number, number][], [NB, NB, NB, road(16)]));
    if (!r.ok || !cw.ok) throw new Error('not ok');
    expect(cw.outcome.achievable.bestGfaM2).toBeCloseTo(r.outcome.achievable.bestGfaM2, 3);
  });
});

describe('side roles survive editing the plot', () => {
  const ring: [number, number][] = [[0, 0], [40, 0], [40, 30], [0, 30]];
  const edges: EdgeSpec[] = [road(16), NB, NB, NB];
  it('a new plot gets its longest side as the road', () => { expect(defaultEdges(ring)[0]).toMatchObject({ role: 'road', rowM: 16 }); expect(defaultEdges(ring).filter((e) => e.role === 'road')).toHaveLength(1); });
  it('moving a corner keeps every side as it was', () => { expect(carryEdges(ring, edges, [[0, 0], [40, 0], [44, 33], [0, 30]])).toEqual(edges); });
  it('adding a corner on the road side makes BOTH halves road with the same ROW', () => {
    const e = carryEdges(ring, edges, [[0, 0], [20, -2], [40, 0], [40, 30], [0, 30]]);
    expect(e.slice(0, 2)).toEqual([road(16), road(16)]); expect(e.slice(2).every((x) => x.role === 'neighbour')).toBe(true);
  });
  it('adding a corner on a neighbour side keeps the road as it was', () => {
    const e = carryEdges(ring, edges, [[0, 0], [40, 0], [40, 30], [20, 33], [0, 30]]);
    expect(e.map((x) => x.role)).toEqual(['road', 'neighbour', 'neighbour', 'neighbour', 'neighbour']);
  });
  it('deleting a corner keeps the road on the side nearest the old road', () => {
    const e = carryEdges(ring, edges, [[0, 0], [40, 0], [40, 30]]);
    expect(e[0]).toEqual(road(16)); expect(e[1].role).toBe('neighbour');
  });
});

describe('map layer data', () => {
  it('pairs each hole with the ring around it, so the setback strip is a frame and not a filled square', () => {
    const outer: [number, number][] = [[0, 0], [60, 0], [60, 60], [0, 60]], hole: [number, number][] = [[10, 10], [10, 50], [50, 50], [50, 10]]; // clockwise
    const other: [number, number][] = [[100, 0], [110, 0], [110, 10], [100, 10]];
    const polys = polygonsOf([outer, hole, other]);
    expect(polys).toHaveLength(2); expect(polys.find((p) => p[0] === outer)).toHaveLength(2); expect(polys.find((p) => p[0] === other)).toHaveLength(1);
    expect((ringsFC([outer, hole]).features[0].geometry as GeoJSON.Polygon).coordinates).toHaveLength(2);
  });
  it('the real setback strip of a 60 m plot is one polygon with one hole', () => {
    const r = computePlan(req(R, [road(16), NB, NB, NB]));
    if (!r.ok) throw new Error('not ok');
    const f = ringsFC(r.spaces.H.setbackStrips).features;
    expect(f).toHaveLength(1); expect((f[0].geometry as GeoJSON.Polygon).coordinates).toHaveLength(2);
  });
  it('builds closed lon/lat rings with the heights the slabs need', () => {
    const r = computePlan(req(R, [road(16), NB, NB, NB]));
    if (!r.ok) throw new Error('not ok');
    const t = r.outcome.designs[0];
    const fc = designFC(t.design.buildings[0].floors, ['#000', '#111']);
    expect(fc.features).toHaveLength(t.design.buildings[0].floors.length);
    for (const f of fc.features) { const c = (f.geometry as GeoJSON.Polygon).coordinates[0]; expect(c[0]).toEqual(c[c.length - 1]); expect(c[0][0]).toBeGreaterThan(100); expect(f.properties!.top).toBeGreaterThan(f.properties!.base); }
    const top = Math.max(...fc.features.map((f) => f.properties!.top)); expect(top).toBeCloseTo(t.metrics.deckHeightM - 0.06, 2);
    expect(envelopeFC(r.spaces.H).features.length).toBeGreaterThan(0);
    expect(edgesFC(R, [road(16), NB, NB, NB]).features.map((f) => f.properties!.role)).toEqual(['road', 'neighbour', 'neighbour', 'neighbour']);
  });
});
