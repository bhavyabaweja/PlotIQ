// Coordinate frames. The engine works in metres in a local transverse-Mercator frame
// (scale factor 1 at the origin), so distances and areas are ground values to better than 1e-6
// within a few km of the origin. No DOM or map imports in src/engine (decision D-13).
import proj4 from 'proj4';

export type LonLat = [number, number];
export type Pt = [number, number]; // metres east, north of the frame origin

export interface Frame {
  origin: LonLat;
  toLocal(p: LonLat): Pt;
  toLonLat(p: Pt): LonLat;
}

export function makeFrame(origin: LonLat): Frame {
  const def = `+proj=tmerc +lat_0=${origin[1]} +lon_0=${origin[0]} +k=1 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs`;
  const conv = proj4('EPSG:4326', def);
  return {
    origin,
    toLocal: (p) => conv.forward(p) as Pt,
    toLonLat: (p) => conv.inverse(p) as LonLat,
  };
}

/** Frame used by the Asoke demo data. Centre of the baked coverage box. */
export const ASOKE_ORIGIN: LonLat = [100.561, 13.738];
export const asokeFrame = (): Frame => makeFrame(ASOKE_ORIGIN);
