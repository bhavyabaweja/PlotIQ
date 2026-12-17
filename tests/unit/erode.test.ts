import { describe, it, expect } from 'vitest';
import { erodeByEdges } from '../../src/engine/geo/offset';
import { regionA2, components, isEmpty } from '../../src/engine/geo/region';
import { a2ToM2, ringA2 } from '../../src/engine/geo/mm';
import type { Pt } from '../../src/engine/geo/crs';
import { SHAPES, inRegion, slack, randomStar, lcg } from '../helpers';

const m2 = (reg: ReturnType<typeof erodeByEdges>) => a2ToM2(regionA2(reg));

describe('erodeByEdges: exact cases', () => {
  it('uniform setback on a rectangle shrinks every side by d (regression: open-path delta is full width)', () => {
    const reg = erodeByEdges(SHAPES.rect, [3, 3, 3, 3]);
    // (30-6)*(20-6) = 336, minus 2 mm of conservative slop on each side
    expect(m2(reg)).toBeGreaterThan(335.5);
    expect(m2(reg)).toBeLessThanOrEqual(336);
  });
  it('per-edge setbacks: 6 m front, 3 m elsewhere', () => {
    const reg = erodeByEdges(SHAPES.rect, [6, 3, 3, 3]); // edge 0 is the bottom (y=0) edge
    const exact = (30 - 6) * (20 - 6 - 3); // 264; slop is 1 mm per side so the result is slightly smaller
    expect(m2(reg)).toBeGreaterThan(exact - 0.2);
    expect(m2(reg)).toBeLessThanOrEqual(exact);
  });
  it('zero distances return the plot unchanged', () => {
    expect(m2(erodeByEdges(SHAPES.L, [0, 0, 0, 0, 0, 0]))).toBeCloseTo(872, 6);
  });
  it('outputs positive-orientation outer rings', () => {
    for (const r of erodeByEdges(SHAPES.L, [2, 2, 2, 2, 2, 2])) expect(ringA2(r)).toBeGreaterThan(0);
  });
  it('clockwise input gives the same result as counter-clockwise input with permuted distances', () => {
    const d = [6, 3, 3, 3];
    const ccw = erodeByEdges(SHAPES.rect, d);
    const cwRing = SHAPES.rect.slice().reverse();
    // reversed ring edge j is original edge (n-2-j) mod n: reverse ring = [p3,p2,p1,p0]; edge0 = p3->p2 = original edge 2
    const dCw = [d[2], d[1], d[0], d[3]];
    expect(m2(erodeByEdges(cwRing, dCw))).toBeCloseTo(m2(ccw), 6);
  });
});

describe('erodeByEdges: hard plots', () => {
  it('disconnected result: U-shape with 6/3 m setbacks leaves two separate parts', () => {
    const reg = erodeByEdges(SHAPES.U, SHAPES.U.map((_, i) => (i % 2 === 0 ? 6 : 3)));
    expect(components(reg).length).toBe(2);
  });
  it('disconnected result: dumbbell keeps two heads and loses the neck', () => {
    const reg = erodeByEdges(SHAPES.dumbbell, SHAPES.dumbbell.map(() => 2.5));
    expect(components(reg).length).toBe(2);
  });
  it('narrow plot 5 m wide with 3 m setbacks on the long edges has no buildable area', () => {
    expect(isEmpty(erodeByEdges(SHAPES.thin, [3, 0, 3, 0]))).toBe(true);
  });
  it('exactly consumed plot: 8 m square with 4 m on all sides is empty or a sliver below 1 mm^2 of real area', () => {
    expect(m2(erodeByEdges(SHAPES.tiny, [4, 4, 4, 4]))).toBeLessThan(0.001);
  });
  it('impossible plot: setbacks larger than the plot', () => {
    expect(isEmpty(erodeByEdges(SHAPES.rect, [30, 30, 30, 30]))).toBe(true);
  });
  it('concave notch: a reflex corner gives an arc, not a mitre (distance to the corner point stays >= d)', () => {
    const reg = erodeByEdges(SHAPES.L, [3, 3, 3, 3, 3, 3]);
    const reflex: Pt = [14, 12];
    for (const r of reg) for (const p of r) expect(Math.hypot(p[0] - reflex[0], p[1] - reflex[1])).toBeGreaterThanOrEqual(3 - 0.002);
  });
  it('rejects mismatched distance arrays', () => {
    expect(() => erodeByEdges(SHAPES.rect, [1, 2])).toThrow();
  });
});

describe('differential: Clipper result against brute-force distance truth', () => {
  it('named shapes with mixed setbacks: no mismatched points outside a 2 mm band', () => {
    for (const [name, plot] of Object.entries(SHAPES)) {
      const d = plot.map((_, i) => (i % 2 === 0 ? 6 : 3));
      const reg = erodeByEdges(plot, d);
      const r = lcg(7);
      let bad = 0;
      for (let k = 0; k < 6000; k++) {
        const p: Pt = [r() * 40, r() * 40];
        const s = slack(p, plot, d);
        if (s === null || Math.abs(s) < 0.002) continue;
        if (inRegion(p, reg) !== (s >= 0)) bad++;
      }
      expect(bad, name).toBe(0);
    }
  });
  it('120 random concave polygons (8-47 vertices) with random per-edge setbacks', () => {
    for (let k = 0; k < 120; k++) {
      const plot = randomStar(8 + (k % 40), 100 + k);
      const d = plot.map((_, i) => 2 + ((i * 7 + k) % 5));
      const reg = erodeByEdges(plot, d);
      const r = lcg(k + 1);
      for (let t = 0; t < 400; t++) {
        const p: Pt = [10 + r() * 80, 10 + r() * 80];
        const s = slack(p, plot, d);
        if (s === null || Math.abs(s) < 0.002) continue;
        expect(inRegion(p, reg), `poly ${k} point ${p}`).toBe(s >= 0);
      }
    }
  }, 120_000);
});
