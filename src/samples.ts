import type { Pt } from './engine/geo/crs';
/**
 * Sample plots in the local metre frame (origin ASOKE_ORIGIN). Each sits on open ground found by
 * scripts/find-open-ground.mjs (no baked building footprint, clear of baked road widths). They are
 * demo shapes, not real parcels, and their zoning is unknown.
 */
export type SampleKind = 'demo' | 'stress';
export const SAMPLE_PLOTS: { id: string; label: string; kind: SampleKind; ring: Pt[] }[] = [
  { id: 'rect', kind: 'demo', label: 'Rectangle', ring: [[-68, 304], [-34, 304], [-34, 368], [-68, 368]] },
  { id: 'l', kind: 'demo', label: 'L-shape (concave)', ring: [[-326, 290], [-292, 290], [-292, 320], [-312, 320], [-312, 380], [-326, 380]] },
  { id: 'u', kind: 'demo', label: 'U-shape (concave)', ring: [[10, -378], [70, -378], [70, -356], [56, -356], [56, -366], [24, -366], [24, -356], [10, -356]] },
  { id: 'tri', kind: 'demo', label: 'Irregular (5 sides)', ring: [[-246, 172], [-210, 170], [-192, 186], [-206, 202], [-240, 198]] },

  { id: 'wavy', kind: 'stress', label: 'Stress test (14 corners)', ring: Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * Math.PI, r = i % 2 ? 42 : 62; return [Math.round((-60 + r * Math.cos(a)) * 100) / 100, Math.round((330 + r * Math.sin(a)) * 100) / 100] as Pt; }) },
];
