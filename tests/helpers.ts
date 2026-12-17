import type { Pt } from '../src/engine/geo/crs';
import type { Region } from '../src/engine/geo/region';
import { pointSegDist } from '../src/engine/geo/exact';

export function inRing(p: Pt, r: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
/** Even-odd membership over all rings of a region (holes handled by parity). */
export function inRegion(p: Pt, reg: Region): boolean {
  let n = 0;
  for (const r of reg) if (inRing(p, r)) n++;
  return n % 2 === 1;
}
/** Brute-force truth: signed slack = min_i (dist to segment i - d_i); >= 0 means buildable. null if outside plot. */
export function slack(p: Pt, plot: Pt[], d: number[]): number | null {
  if (!inRing(p, plot)) return null;
  let m = Infinity;
  for (let i = 0; i < plot.length; i++) m = Math.min(m, pointSegDist(p, plot[i], plot[(i + 1) % plot.length]) - d[i]);
  return m;
}
export function lcg(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
export function randomStar(n: number, seed: number): Pt[] {
  const r = lcg(seed); const pts: Pt[] = [];
  for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n, rad = 14 + r() * 26; pts.push([Math.round((50 + rad * Math.cos(a)) * 1000) / 1000, Math.round((50 + rad * Math.sin(a)) * 1000) / 1000]); }
  return pts;
}
export const SHAPES: Record<string, Pt[]> = {
  rect: [[0, 0], [30, 0], [30, 20], [0, 20]],
  L: [[0, 0], [40, 0], [40, 12], [14, 12], [14, 40], [0, 40]],
  U: [[0, 0], [40, 0], [40, 30], [28, 30], [28, 10], [12, 10], [12, 30], [0, 30]],
  dumbbell: [[0, 0], [14, 0], [14, 8], [26, 8], [26, 0], [40, 0], [40, 14], [26, 14], [26, 6], [14, 6], [14, 14], [0, 14]],
  thin: [[0, 0], [30, 0], [30, 5], [0, 5]],
  tiny: [[0, 0], [8, 0], [8, 8], [0, 8]],
};
