// Buildable space for one building, floor by floor: per-edge setbacks from the WHOLE building's class,
// intersected with the continuous 2:1 envelope evaluated at each floor's top. Pure and UI-independent.
import { erodeByEdges } from './geo/offset';
import type { Region } from './geo/region';
import { regionA2 } from './geo/region';
import { ringA2 } from './geo/mm';
import { envelopePlanes, envelopeRegion, reachOf } from './envelope/envelope';
import type { BuildingClass, Plot } from './model/types';
import { edgeRequirements, type EdgeRequirement } from './rules/setbacks';
import { YA9 } from './zone/ya9';

/** Class of a CANDIDATE building (before its floors exist). Same thresholds as classifyBuilding. */
export function candidateClass(p: { storeys: number; hDeckM: number; parapetM: number; totalM2: number; maxFloorM2: number; id?: string }): BuildingClass {
  const hDeckMm = Math.round(p.hDeckM * 1000), hTopMm = hDeckMm + Math.round(p.parapetM * 1000);
  const highRise = hDeckMm >= YA9.highRiseM * 1000;
  const extraLarge = p.totalM2 >= YA9.extraLargeM2 || p.maxFloorM2 >= YA9.extraLargeM2;
  return {
    buildingId: p.id ?? 'candidate', storeys: p.storeys, hDeckM: hDeckMm / 1000, hTopM: hTopMm / 1000,
    totalA2: Math.round(p.totalM2 * 2e6), maxFloorA2: Math.round(p.maxFloorM2 * 2e6),
    highRise, extraLarge, regime: highRise || extraLarge ? 'H' : 'L', tall: p.storeys > 2 || hTopMm > 8000,
  };
}

export interface FeasibleSpace {
  requirements: EdgeRequirement[];
  /** Plot minus per-edge setbacks for this building class (no height limit applied). */
  setbackRegion: Region;
  /** floors[k-1] = region where floor k (slab top at k*floorHeight) may be placed. Stops at the first empty floor. */
  floors: { level: number; z1M: number; region: Region }[];
}

export function feasibleSpace(plot: Plot, cls: BuildingClass, floorHeightM: number, parapetM: number, maxFloors: number): FeasibleSpace {
  const requirements = edgeRequirements(plot, cls);
  const setbackRegion = erodeByEdges(plot.ring, requirements.map((r) => r.distM));
  const planes = envelopePlanes(plot);
  const reach = reachOf(plot);
  const floors: FeasibleSpace['floors'] = [];
  if (regionA2(setbackRegion) <= 0) return { requirements, setbackRegion, floors };
  for (let k = 1; k <= maxFloors; k++) {
    const z1 = Math.round(k * floorHeightM * 1000) / 1000;
    const region = planes.length ? envelopeRegion(setbackRegion, planes, z1 + parapetM, reach) : setbackRegion;
    if (regionA2(region) <= 0) break;
    floors.push({ level: k, z1M: z1, region });
  }
  return { requirements, setbackRegion, floors };
}

/** Smallest footprint worth calling a floor. Slivers left over where the envelope or setbacks pinch a region are dropped. */
export const MIN_FLOOR_RING_M2 = 4;
export function usableRings(region: Region): import('./geo/crs').Pt[][] {
  return region.filter((r) => ringA2(r) >= MIN_FLOOR_RING_M2 * 2e6);
}
