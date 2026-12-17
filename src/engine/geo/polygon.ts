import type { Pt } from './crs';

/** Signed area, positive for counter-clockwise rings. Ring is open (no repeated last point). */
export function signedArea(r: Pt[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i];
    const [x2, y2] = r[(i + 1) % r.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}
export const area = (r: Pt[]): number => Math.abs(signedArea(r));
export const perimeter = (r: Pt[]): number => r.reduce((s, p, i) => s + Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]), 0);

export function centroid(r: Pt[]): Pt {
  const a = signedArea(r);
  if (Math.abs(a) < 1e-12) return r[0];
  let cx = 0, cy = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length];
    const f = x1 * y2 - x2 * y1;
    cx += (x1 + x2) * f; cy += (y1 + y2) * f;
  }
  return [cx / (6 * a), cy / (6 * a)];
}

/** Drop a closing point equal to the first one, and consecutive duplicates. */
export function openRing(r: Pt[], tol = 1e-9): Pt[] {
  const out: Pt[] = [];
  for (const p of r) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > tol) out.push(p);
  }
  if (out.length > 1) {
    const f = out[0], l = out[out.length - 1];
    if (Math.hypot(f[0] - l[0], f[1] - l[1]) <= tol) out.pop();
  }
  return out;
}

export const toCCW = (r: Pt[]): Pt[] => (signedArea(r) < 0 ? r.slice().reverse() : r);

function cross(o: Pt, a: Pt, b: Pt) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
function onSeg(a: Pt, b: Pt, p: Pt) { return Math.min(a[0], b[0]) - 1e-9 <= p[0] && p[0] <= Math.max(a[0], b[0]) + 1e-9 && Math.min(a[1], b[1]) - 1e-9 <= p[1] && p[1] <= Math.max(a[1], b[1]) + 1e-9; }
export function segmentsIntersect(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const e = 1e-9;
  if (Math.abs(d1) < e && onSeg(a, b, c)) return true;
  if (Math.abs(d2) < e && onSeg(a, b, d)) return true;
  if (Math.abs(d3) < e && onSeg(c, d, a)) return true;
  if (Math.abs(d4) < e && onSeg(c, d, b)) return true;
  return false;
}

export type PolygonIssue = 'too-few-vertices' | 'self-intersecting' | 'zero-area' | 'too-small' | 'too-large';
export interface Validation { ok: boolean; issues: PolygonIssue[]; areaM2: number; }

/** Validate an open ring in metres. Min/max area guard against accidental clicks and map-sized shapes. */
export function validatePlot(ring: Pt[], opts = { minAreaM2: 100, maxAreaM2: 100_000 }): Validation {
  const r = openRing(ring);
  const issues: PolygonIssue[] = [];
  if (r.length < 3) return { ok: false, issues: ['too-few-vertices'], areaM2: 0 };
  const n = r.length;
  outer: for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue; // adjacent edges share a vertex
      if (segmentsIntersect(r[i], r[(i + 1) % n], r[j], r[(j + 1) % n])) { issues.push('self-intersecting'); break outer; }
    }
  }
  const a = area(r);
  if (a < 1e-6) issues.push('zero-area');
  else if (a < opts.minAreaM2) issues.push('too-small');
  else if (a > opts.maxAreaM2) issues.push('too-large');
  return { ok: issues.length === 0, issues, areaM2: a };
}
