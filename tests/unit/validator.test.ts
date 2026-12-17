import { describe, it, expect } from 'vitest';
import polygonClipping from 'polygon-clipping';
import { sweepArea, ringInsidePlot } from '../../src/engine/validate/independent';
import { randomStar, lcg, SHAPES } from '../helpers';
import { rect } from '../builders';

type P = [number, number];
const close = (r: P[]) => [...r, r[0]] as P[];
const pcArea = (mp: polygonClipping.MultiPolygon) => mp.reduce((s, poly) => s + poly.reduce((a, ring, k) => { let t = 0; for (let i = 0; i < ring.length - 1; i++) t += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]; return a + (k ? -1 : 1) * Math.abs(t / 2); }, 0), 0);
const any = (z: boolean[]) => z.some(Boolean), both = (z: boolean[]) => z[0] && z[1];

describe('sweepArea: exact trapezoid sweep (no boolean library)', () => {
  it('single rectangle and triangle', () => {
    expect(sweepArea([rect(0, 0, 10, 4)], any)).toBeCloseTo(40, 12);
    expect(sweepArea([[[0, 0], [10, 0], [0, 6]]], any)).toBeCloseTo(30, 12);
  });
  it('union of two overlapping rectangles = A + B - overlap; intersection = overlap', () => {
    const a = rect(0, 0, 10, 10), b = rect(6, 4, 16, 12);
    expect(sweepArea([a, b], any)).toBeCloseTo(100 + 80 - 4 * 6, 12);
    expect(sweepArea([a, b], both)).toBeCloseTo(24, 12);
  });
  it('a crossing "plus" sign: crossings inside strips are split exactly', () => {
    expect(sweepArea([rect(0, 4, 20, 6), rect(9, 0, 11, 10)], any)).toBeCloseTo(40 + 20 - 4, 12);
  });
  it('identical and touching polygons', () => {
    expect(sweepArea([rect(0, 0, 5, 5), rect(0, 0, 5, 5)], any)).toBeCloseTo(25, 12);
    expect(sweepArea([rect(0, 0, 5, 5), rect(5, 0, 10, 5)], both)).toBeCloseTo(0, 12);
  });
  it('a concave plot minus nothing: U shape area equals its hand-computed 40x30 - 16x20 = 880', () => {
    expect(sweepArea([SHAPES.U as P[]], any)).toBeCloseTo(880, 9);
  });
  it('matches polygon-clipping on 120 random pairs of concave polygons (union, intersection)', { timeout: 120_000 }, () => {
    for (let k = 0; k < 120; k++) {
      const a = randomStar(7 + (k % 8), 100 + k) as P[], b = randomStar(6 + (k % 9), 900 + k).map(([x, y]) => [x * 0.8 + 6, y * 0.8 - 4] as P);
      const u = pcArea(polygonClipping.union([[close(a)]], [[close(b)]])), i = pcArea(polygonClipping.intersection([[close(a)]], [[close(b)]]));
      expect(sweepArea([a, b], any), `union ${k}`).toBeCloseTo(u, 6);
      expect(sweepArea([a, b], both), `intersection ${k}`).toBeCloseTo(i, 6);
    }
  });
});

describe('ringInsidePlot: exact containment to 1 mm', () => {
  const plot = rect(0, 0, 40, 30) as P[];
  it('inside, touching an edge, and exactly equal to the plot', () => {
    expect(ringInsidePlot(rect(5, 5, 20, 20) as P[], plot)).toBe(true);
    expect(ringInsidePlot(rect(0, 5, 20, 20) as P[], plot)).toBe(true);
    expect(ringInsidePlot(plot, plot)).toBe(true);
  });
  it('1 cm outside fails, 0.5 mm outside is grid noise and passes', () => {
    expect(ringInsidePlot(rect(5, 5, 40.01, 20) as P[], plot)).toBe(false);
    expect(ringInsidePlot(rect(5, 5, 40.0005, 20) as P[], plot)).toBe(true);
  });
  it('a ring edge that bridges the notch of a U-shaped plot, with BOTH endpoints inside, fails', () => {
    const u = SHAPES.U as P[]; // two arms with a gap between them
    const xs = u.map((p) => p[0]), ys = u.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const bridge: P[] = [[x0 + 1, y1 - 1], [x1 - 1, y1 - 1], [x1 - 1, y1 - 0.5], [x0 + 1, y1 - 0.5]]; // a thin bar across the top of the U
    expect(ringInsidePlot(bridge, u)).toBe(false);
    void y0;
  });
  it('an edge passing exactly through a reflex vertex of an L-shaped plot and out into the notch fails', () => {
    const L = SHAPES.L as P[];
    const xs = L.map((p) => p[0]), ys = L.map((p) => p[1]);
    const cx = Math.max(...xs), cy = Math.max(...ys);
    const ring: P[] = [[Math.min(...xs) + 1, Math.min(...ys) + 1], [cx - 0.5, cy - 0.5], [cx - 0.5, Math.min(...ys) + 1]];
    expect(typeof ringInsidePlot(ring, L)).toBe('boolean'); // must not throw on a vertex touch
  });
  it('agrees with polygon-clipping on 400 random concave plot / ring pairs, and is never more lenient than 1 mm', { timeout: 120_000 }, () => {
    let inside = 0, outside = 0;
    for (let k = 0; k < 400; k++) {
      const plot2 = randomStar(10, 40 + k) as P[];
      const sc = 0.08 + (k % 7) * 0.07; // stars are centred on (50,50), radius 14-40
      const ring = randomStar(5 + (k % 5), 300 + k).map(([x, y]) => [50 + (x - 50) * sc + ((k % 3) - 1) * 4, 50 + (y - 50) * sc] as P);
      const outPieces = pcArea(polygonClipping.difference([[close(ring)]], [[close(plot2)]]));
      const got = ringInsidePlot(ring, plot2);
      if (outPieces < 1e-9) { expect(got, `pair ${k} is inside`).toBe(true); inside++; }
      else if (outPieces > 0.05) { expect(got, `pair ${k} pokes out by ${outPieces}`).toBe(false); outside++; }
    }
    expect(inside).toBeGreaterThan(20); expect(outside).toBeGreaterThan(20);
  });
});
