import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { SAMPLE_PLOTS, DEMO_VIEW } from '../../src/samples';
import { asokeFrame } from '../../src/engine/geo/crs';
import { validatePlot } from '../../src/engine/geo/polygon';
import { overlappingFootprints, type Footprint } from '../../src/engine/geo/overlap';
import { computePlan } from '../../src/engine/plan';
import { defaultEdges } from '../../src/state/plotState';
import { ZONE_OK } from '../builders';

const frame = asokeFrame();
const meta = JSON.parse(fs.readFileSync('public/data/demo.meta.json', 'utf8'));
const [w, s, e, n] = meta.bboxLonLat as number[];
const buildings = JSON.parse(fs.readFileSync('public/data/demo.buildings.geojson', 'utf8')).features as GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>[];
const footprints: Footprint[] = buildings.map((f) => {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return { id: String((f.properties as { osmId: string }).osmId), rings: polys.map((p) => p[0].slice(0, -1).map((c) => frame.toLocal([c[0], c[1]]))) };
});

describe('sample plots', () => {
  for (const sp of SAMPLE_PLOTS) {
    it(`${sp.id} is a valid plot inside the detailed coverage box`, () => {
      expect(validatePlot(sp.ring).ok).toBe(true);
      for (const p of sp.ring) { const [lo, la] = frame.toLonLat(p); expect(lo).toBeGreaterThan(w); expect(lo).toBeLessThan(e); expect(la).toBeGreaterThan(s); expect(la).toBeLessThan(n); }
    });
  }
  it('demo plots (not the stress test) sit on open ground, so the demo does not silently demolish anything', () => {
    for (const sp of SAMPLE_PLOTS.filter((x) => x.kind === 'demo')) expect(overlappingFootprints(sp.ring, footprints)).toEqual([]);
  });
  it('the map opens on the demo block', () => {
    const rect = SAMPLE_PLOTS.find((x) => x.id === 'rect')!;
    const [lo, la] = frame.toLonLat([rect.ring.reduce((a, p) => a + p[0], 0) / 4, rect.ring.reduce((a, p) => a + p[1], 0) / 4]);
    expect(Math.hypot((lo - DEMO_VIEW[0]) * 108000, (la - DEMO_VIEW[1]) * 110600)).toBeLessThan(30);
  });
  it('the demo plot gets two feasible designs', () => {
    const ring = SAMPLE_PLOTS.find((x) => x.id === 'rect')!.ring;
    const r = computePlan({ id: 1, ring, edges: defaultEdges(ring), type: 'condo', zone: ZONE_OK, facts: {} });
    expect(r.ok && r.outcome.designs.length).toBe(2);
  });
});
