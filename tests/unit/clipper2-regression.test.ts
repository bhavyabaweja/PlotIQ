import { describe, it, expect } from 'vitest';
import fixture from '../golden/clipper2-failing-cases.json';
import { erodeByEdges } from '../../src/engine/geo/offset';
import { ringBoundaryToSegDist } from '../../src/engine/geo/exact';
import type { Pt } from '../../src/engine/geo/crs';

describe('regression: plots on which Clipper2-js left setback regions too generous (D-26)', () => {
  for (const c of fixture.cases) {
    it(`${c.id}: every region point is at least its edge's setback away (<= 0.5 mm tolerance)`, () => {
      const ring = c.ring as Pt[];
      const reg = erodeByEdges(ring, c.distM);
      expect(reg.length).toBeGreaterThan(0);
      for (const rg of reg) ring.forEach((_, j) => {
        if (c.distM[j] === 0) return;
        expect(c.distM[j] - ringBoundaryToSegDist(rg, ring[j], ring[(j + 1) % ring.length])).toBeLessThanOrEqual(0.0005);
      });
    });
  }
});
