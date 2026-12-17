import type { BuildingClass, EdgeSpec, Plot } from '../model/types';
import { inwardNormal } from '../plot';
import { dotPt } from '../envelope/vec';

export interface SetbackTerm { ruleId: string; distM: number; note: string }
export interface EdgeRequirement { edge: number; role: EdgeSpec['role']; distM: number; ruleId: string; terms: SetbackTerm[] }

/** Distance from the plot's road edge that a building must keep, by right-of-way width W (matrix S1-S4). */
export function roadTerms(wM: number, tall: boolean): SetbackTerm[] {
  const t: SetbackTerm[] = [];
  if (wM < 6) t.push({ ruleId: 'S1', distM: Math.max(0, 3 - wM / 2), note: `road ROW ${wM} m < 6 m: 3 m from road centre line` });
  if (tall) {
    if (wM < 10) t.push({ ruleId: 'S2', distM: Math.max(0, 6 - wM / 2), note: `ROW ${wM} m < 10 m, over 2 storeys or 8 m: 6 m from centre line` });
    else if (wM <= 20) t.push({ ruleId: 'S3', distM: wM / 10, note: `ROW ${wM} m in 10-20 m: one tenth of ROW from road boundary` });
    else t.push({ ruleId: 'S4', distM: 2, note: `ROW ${wM} m > 20 m: 2 m from road boundary` });
  }
  return t;
}

/** Planned-road inset t: distance from the existing road edge to the supplied planned boundary line (>= 0), else 0. */
export function plannedInsetM(plot: Plot, i: number): number {
  const e = plot.edges[i];
  if (e.role !== 'road' || !e.planned) return 0;
  const a = plot.ring[i], n = inwardNormal(plot, i);
  const ta = dotPt([e.planned.a[0] - a[0], e.planned.a[1] - a[1]], n);
  const tb = dotPt([e.planned.b[0] - a[0], e.planned.b[1] - a[1]], n);
  const t = Math.min(ta, tb);
  // only a line on the inner side of the existing boundary counts; a line outside it changes nothing here
  return t > 0 ? t : 0;
}

/**
 * Required clear distance for every plot edge, from the WHOLE building's classification:
 *  neighbour edge: 6 m if high-rise/extra-large (S8); else 3 m if hTop > 9 m, else 2 m (S6, walls with openings assumed, D-23)
 *  road edge: road table by ROW and `tall` (S1-S4); high-rise/extra-large: at least 6 m (S8)
 *  planned road geometry supplied: measured from the planned line with the planned width (Z14/H7)
 */
export function edgeRequirements(plot: Plot, cls: BuildingClass): EdgeRequirement[] {
  return plot.edges.map((e, i) => {
    const terms: SetbackTerm[] = [];
    if (e.role === 'neighbour') {
      if (cls.regime === 'H') terms.push({ ruleId: 'S8', distM: 6, note: 'high-rise or extra-large: 6.00 m from other owners\' land (MR 33 ข้อ ๔)' });
      else terms.push({ ruleId: 'S6', distM: cls.hTopM > 9 ? 3 : 2, note: cls.hTopM > 9 ? 'wall with openings, building over 9 m: 3 m' : 'wall with openings, building up to 9 m: 2 m' });
    } else {
      const inset = plannedInsetM(plot, i);
      const w = (e.rowM ?? 0) + inset;
      for (const t of roadTerms(w, cls.tall)) terms.push({ ...t, distM: t.distM + inset, note: t.note + (inset ? ` (measured from supplied planned line, ${inset.toFixed(2)} m inside the existing boundary)` : '') });
      if (inset > 0 && terms.length === 0) terms.push({ ruleId: 'Z14', distM: inset, note: 'land inside the supplied planned road is not buildable' });
      if (cls.regime === 'H') terms.push({ ruleId: 'S8', distM: 6 + inset, note: 'high-rise or extra-large: 6.00 m from public roads (MR 33 ข้อ ๔)' });
    }
    // O7 (Ordinance 2544 ข้อ ๕๕): open space around the building, 1 m up to 15 m and 2 m above, applies on every side
    terms.push({ ruleId: 'O7', distM: cls.hTopM > 15 ? 2 : 1, note: cls.hTopM > 15 ? 'open space around a building over 15 m: 2 m' : 'open space around a building up to 15 m: 1 m' });
    const bind = terms.reduce((a, b) => (b.distM > a.distM ? b : a));
    return { edge: i, role: e.role, distM: bind.distM, ruleId: bind.ruleId, terms };
  });
}
