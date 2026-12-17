import { describe, it, expect } from 'vitest';
import proj4 from 'proj4';
import { makeFrame, ASOKE_ORIGIN } from '../../src/engine/geo/crs';
import { area, signedArea, validatePlot, openRing, centroid } from '../../src/engine/geo/polygon';

const frame = makeFrame(ASOKE_ORIGIN);

describe('polygon basics', () => {
  it('area of a 50 x 40 rectangle is 2000', () => {
    expect(area([[0, 0], [50, 0], [50, 40], [0, 40]])).toBeCloseTo(2000, 9);
  });
  it('signed area is positive for CCW, negative for CW', () => {
    const sq: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    expect(signedArea(sq)).toBe(100);
    expect(signedArea(sq.slice().reverse())).toBe(-100);
  });
  it('L shape area', () => {
    expect(area([[0, 0], [40, 0], [40, 12], [14, 12], [14, 40], [0, 40]])).toBeCloseTo(40 * 12 + 14 * 28, 9);
  });
  it('centroid of a rectangle', () => {
    const c = centroid([[0, 0], [10, 0], [10, 20], [0, 20]]);
    expect(c[0]).toBeCloseTo(5, 9); expect(c[1]).toBeCloseTo(10, 9);
  });
  it('openRing drops closing and duplicate points', () => {
    expect(openRing([[0, 0], [1, 0], [1, 0], [1, 1], [0, 0]])).toEqual([[0, 0], [1, 0], [1, 1]]);
  });
});

describe('validatePlot', () => {
  it('accepts a simple polygon', () => expect(validatePlot([[0, 0], [30, 0], [30, 20], [0, 20]]).ok).toBe(true));
  it('rejects a bow-tie', () => expect(validatePlot([[0, 0], [30, 20], [30, 0], [0, 20]]).issues).toContain('self-intersecting'));
  it('rejects fewer than 3 vertices', () => expect(validatePlot([[0, 0], [5, 5]]).issues).toEqual(['too-few-vertices']));
  it('rejects collinear zero-area input', () => expect(validatePlot([[0, 0], [10, 0], [20, 0]]).issues).toContain('zero-area'));
  it('flags tiny and huge plots', () => {
    expect(validatePlot([[0, 0], [5, 0], [5, 5], [0, 5]]).issues).toContain('too-small');
    expect(validatePlot([[0, 0], [1000, 0], [1000, 1000], [0, 1000]]).issues).toContain('too-large');
  });
  it('accepts a concave U shape', () => {
    expect(validatePlot([[0, 0], [40, 0], [40, 30], [28, 30], [28, 10], [12, 10], [12, 30], [0, 30]]).ok).toBe(true);
  });
  it('detects a self-touching ring', () => {
    expect(validatePlot([[0, 0], [20, 0], [20, 20], [10, 0.0], [0, 20]]).ok).toBe(false);
  });
});

describe('frame accuracy', () => {
  it('round-trips lon/lat to metres and back within 1 micrometre', () => {
    const ll: [number, number] = [100.5634, 13.7391];
    const back = frame.toLonLat(frame.toLocal(ll));
    expect(Math.abs(back[0] - ll[0])).toBeLessThan(1e-11);
    expect(Math.abs(back[1] - ll[1])).toBeLessThan(1e-11);
  });
  it('a 50 x 40 m local rectangle placed on the globe measures 2000 m2', () => {
    const local: [number, number][] = [[-300, 200], [-250, 200], [-250, 240], [-300, 240]];
    const roundTrip = local.map((p) => frame.toLocal(frame.toLonLat(p)));
    expect(area(roundTrip)).toBeCloseTo(2000, 6);
  });
  it('agrees with an independent projection (UTM 47N, divided by its grid scale factor squared)', () => {
    const local: [number, number][] = [[-120, -80], [90, -60], [110, 70], [-20, 110], [-100, 40]];
    const ll = local.map((p) => frame.toLonLat(p));
    const utm = ll.map((p) => proj4('EPSG:4326', '+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs', p) as [number, number]);
    // UTM scale factor at the plot: derived from a short baseline, not hard-coded
    const a = proj4('EPSG:4326', '+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs', frame.toLonLat([0, 0]));
    const b = proj4('EPSG:4326', '+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs', frame.toLonLat([100, 0]));
    const k = Math.hypot(b[0] - a[0], b[1] - a[1]) / 100;
    expect(area(utm) / (k * k) / area(local)).toBeCloseTo(1, 4);
    expect(Math.abs(k - 1)).toBeGreaterThan(1e-5); // the check is meaningful: UTM does distort here
  });
});

import { overlappingFootprints } from '../../src/engine/geo/overlap';
describe('overlappingFootprints', () => {
  const plot: [number, number][] = [[0, 0], [40, 0], [40, 30], [0, 30]];
  const sq = (x: number, y: number, s: number): [number, number][] => [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
  it('finds partial, full and no overlaps and reports areas', () => {
    const res = overlappingFootprints(plot, [
      { id: 'inside', rings: [sq(10, 10, 5)] },
      { id: 'partial', rings: [sq(35, 25, 10)] },
      { id: 'outside', rings: [sq(100, 100, 10)] },
      { id: 'touching', rings: [sq(40, 0, 10)] },
    ]);
    const m = Object.fromEntries(res.map((r) => [r.id, r.overlapM2]));
    expect(m.inside).toBeCloseTo(25, 6);
    expect(m.partial).toBeCloseTo(25, 6);
    expect(m.outside).toBeUndefined();
    expect(m.touching).toBeUndefined();
  });
});
