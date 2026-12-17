// Numeric policy (decision D-22). All engine geometry is snapped to integer millimetres in the
// single local metric frame (crs.ts). Areas are carried as TWICE the area in mm^2 ("A2") so the
// shoelace sum stays an exact integer, and threshold tests on areas are exact integer comparisons.
import type { Pt } from './crs';

export const MM = 1000;
/** Tolerance for length comparisons (half a millimetre, the snap resolution). */
export const EPS_M = 0.0005;
/** Extra distance added to computed buildable regions so that regions are conservative by 1 mm. */
export const REGION_SLOP_M = 0.002; // >= arc chord error (1 mm) + snap rounding (0.5 mm), so every region point is at least d - 0.0005 from the edge

export const toMm = (m: number): number => Math.round(m * MM);
export const snap = (m: number): number => toMm(m) / MM;
export const snapPt = (p: Pt): Pt => [snap(p[0]), snap(p[1])];

/** Signed twice-area in mm^2 of a ring given in metres. Exact integer for coordinates up to ~1e7 mm. */
export function ringA2(r: Pt[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const x1 = toMm(r[i][0]), y1 = toMm(r[i][1]);
    const x2 = toMm(r[(i + 1) % r.length][0]), y2 = toMm(r[(i + 1) % r.length][1]);
    s += x1 * y2 - x2 * y1;
  }
  return s;
}
export const a2ToM2 = (a2: number): number => a2 / 2 / (MM * MM);
export const m2ToA2 = (m2: number): number => Math.round(m2 * 2 * MM * MM);

/** Exact test  a*ka >= b*kb  for non-negative integers (BigInt, no overflow, no rounding). */
export const geqScaled = (a: number, ka: number, b: number, kb: number): boolean => BigInt(Math.round(a)) * BigInt(ka) >= BigInt(Math.round(b)) * BigInt(kb);

/** A floor may lie this far outside the plot (grid snapping of a vertex on a diagonal edge reaches ~0.7 mm). */
export const CONTAIN_TOL_M = 0.001;
/** Two rings of one floor may overlap by this much before X1 fails (grid-noise slivers along a shared edge). */
export const OVERLAP_TOL_M2 = 0.05;
