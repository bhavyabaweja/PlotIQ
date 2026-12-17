import type { LonLat } from '../engine/geo/crs';
export interface SurroundingsMeta {
  area: string; bboxLonLat: [number, number, number, number]; osmSnapshot: string | null;
  attribution: string; licenceUrl: string; zoning: string;
  counts: { buildings: number; roads: number; heightFromTag: number; heightFromLevels: number; heightEstimated: number };
}
export type PlotRing = LonLat[]; // open ring in lon/lat
