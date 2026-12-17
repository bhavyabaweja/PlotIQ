import { describe, it, expect } from 'vitest';
import { erodeByEdges, capsule } from '../../src/engine/geo/offset';
import { ringBoundaryToSegDist, pointSegDist } from '../../src/engine/geo/exact';
import { ringA2 } from '../../src/engine/geo/mm';
import { randomStar, lcg } from '../helpers';

describe('every region point honours its setback (D-26: replaces the ClipperOffset arcs)', () => {
  it('capsule polygon contains the true disc: every polygon edge is at least r from both centres', () => {
    for (const r of [0.5, 2, 3, 6, 6.5, 12, 40]) {
      const c = capsule([0, 0], [15.3, 7.1], r);
      for (let i = 0; i < c.length; i++) {
        const a = c[i], b = c[(i + 1) % c.length];
        expect(pointSegDist([0, 0], a, b)).toBeGreaterThanOrEqual(r - 1e-9);
        expect(pointSegDist([15.3, 7.1], a, b)).toBeGreaterThanOrEqual(r - 1e-9);
      }
    }
  });
  it('capsule overshoots the true radius by at most 0.6 mm', () => {
    for (const r of [2, 6, 12]) {
      const c = capsule([0, 0], [10, 0], r);
      const far = Math.max(...c.map((p) => pointSegDist(p, [0, 0], [10, 0])));
      expect(far - r).toBeLessThan(0.0006);
    }
  });
  it('1,500 random edge/distance pairs on 500 random concave plots: shortfall never exceeds 0.5 mm', { timeout: 300_000 }, () => {
    let checks = 0, worst = -Infinity;
    for (let k = 0; k < 500; k++) {
      const r = lcg(k + 1);
      const ring = randomStar(8 + (k % 14), 7000 + k);
      const dist = ring.map(() => [0, 2, 3, 6, 6.5, 12][Math.floor(r() * 6)]);
      for (const rg of erodeByEdges(ring, dist)) for (let j = 0; j < ring.length; j++) {
        if (dist[j] === 0) continue;
        worst = Math.max(worst, dist[j] - ringBoundaryToSegDist(rg, ring[j], ring[(j + 1) % ring.length])); checks++;
      }
    }
    expect(checks).toBeGreaterThan(5000);
    expect(worst).toBeLessThanOrEqual(0.0005);
  });
  it('region remains positively oriented', () => {
    for (const rg of erodeByEdges([[0, 0], [30, 0], [30, 20], [0, 20]], [6, 3, 3, 3])) expect(ringA2(rg)).toBeGreaterThan(0);
  });
});
