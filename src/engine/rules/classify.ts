import { toMm, ringA2 } from '../geo/mm';
import { YA9 } from '../zone/ya9';
import type { Building, BuildingClass, Design } from '../model/types';

/**
 * Classify a WHOLE building (decision D-11 and review point 1). Height and size classes are
 * properties of the building, so setbacks use these values for every floor, never a per-floor height.
 *  - highRise: roof-deck height >= 23.00 m (MR 33/2535 ข้อ ๑, matrix S8/H6)
 *  - extraLarge: ONE building with all-floor area >= 10,000 m2 or any single floor >= 10,000 m2 (MR 33 ข้อ ๑, S12)
 *  - tall: more than 2 storeys or higher than 8 m (MR 55 ข้อ ๔๑ ¶2, matrix S2-S4)
 */
export function classifyBuilding(b: Building, parapetM: number): BuildingClass {
  const levels = new Set(b.floors.map((f) => f.level));
  const storeys = levels.size;
  const hDeckMm = Math.max(0, ...b.floors.map((f) => toMm(f.z1M)));
  const hTopMm = hDeckMm + toMm(parapetM);
  let totalA2 = 0, maxFloorA2 = 0;
  for (const f of b.floors) {
    const a = f.rings.reduce((s, r) => s + Math.abs(ringA2(r)), 0);
    totalA2 += a; maxFloorA2 = Math.max(maxFloorA2, a);
  }
  const limitA2 = YA9.extraLargeM2 * 2 * 1_000_000;
  const highRise = hDeckMm >= YA9.highRiseM * 1000;
  const extraLarge = totalA2 >= limitA2 || maxFloorA2 >= limitA2;
  return {
    buildingId: b.id, storeys, hDeckM: hDeckMm / 1000, hTopM: hTopMm / 1000, totalA2, maxFloorA2, highRise, extraLarge,
    regime: highRise || extraLarge ? 'H' : 'L',
    tall: storeys > 2 || hTopMm > 8000,
  };
}
export const classifyDesign = (d: Design): BuildingClass[] => d.buildings.map((b) => classifyBuilding(b, d.parapetM));
