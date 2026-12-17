import type { Pt } from '../geo/crs';
export const dotPt = (a: Pt, b: Pt): number => a[0] * b[0] + a[1] * b[1];
