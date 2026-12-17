import type { Pt } from './engine/geo/crs';
/**
 * Sample plots in the local metre frame (origin ASOKE_ORIGIN; the demo block is about 2.2 km east of it, in Thonglor). Each sits on open ground found by
 * scripts/find-open-ground.mjs (no baked building footprint, clear of baked road widths). They are
 * demo shapes, not real parcels, and their zoning is unknown.
 */
export type SampleKind = 'demo' | 'stress';
export const SAMPLE_PLOTS: { id: string; label: string; kind: SampleKind; ring: Pt[] }[] = [
  { id: 'rect', kind: 'demo', label: 'Rectangle', ring: [[2183, -332], [2241, -332], [2241, -294], [2183, -294]] },
  { id: 'l', kind: 'demo', label: 'L-shape (concave)', ring: [[1901, -33], [1945, -33], [1945, -8], [1923, -8], [1923, 21], [1901, 21]] },
  { id: 'u', kind: 'demo', label: 'U-shape (concave)', ring: [[1859, 163], [1897, 163], [1897, 203], [1884, 203], [1884, 180], [1872, 180], [1872, 203], [1859, 203]] },
  { id: 'tri', kind: 'demo', label: 'Irregular (5 sides)', ring: [[1996, -139], [2016, -141], [2020, -120], [2014, -96], [1998, -94]] },

  { id: 'wavy', kind: 'stress', label: 'Stress test (14 corners)', ring: Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * Math.PI, r = i % 2 ? 42 : 62; return [Math.round((-60 + r * Math.cos(a)) * 100) / 100, Math.round((330 + r * Math.sin(a)) * 100) / 100] as Pt; }) },
];

/** Where the map opens: centre of the Thonglor demo rectangle (lon, lat). */
export const DEMO_VIEW: [number, number] = [100.58145, 13.73517];
