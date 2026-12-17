// Every rule the engine emits is registered here under its ID from docs/REGULATORY_MATRIX.md, with its
// source. tests/unit/registry.test.ts parses the matrix and fails if an ID is missing, unknown, or
// classified twice (decision D-14). `cite(id)` throws for an unregistered rule, so a check cannot be
// emitted without a source.
export interface RuleMeta { title: string; source: string }

export const IMPLEMENTED: Record<string, RuleMeta> = {
  Z1: { title: 'Plan in force (disclosure)', source: 'Plan B.E. 2556 ข้อ ๑; Town Planning Act 2562 §3, §109, §111; BMA Ordinance 2569 preamble' },
  Z2: { title: 'Zone is ย.9 (user-confirmed, not verified)', source: 'Plan B.E. 2556 ข้อ ๗, ๑๖. Zone evidence supplied by the user; not independently verified' },
  Z9: { title: 'Floor area ratio', source: 'Plan B.E. 2556 ข้อ ๑๖ (๑), ข้อ ๔: total floor area of all floors <= 7 x site area' },
  Z11: { title: 'Open space ratio (OSR)', source: 'Plan B.E. 2556 ข้อ ๑๖ (๒), ข้อ ๔: open space >= 4.5% of total floor area' },
  O1: { title: 'Residential open space, share of site', source: 'Bangkok Building Ordinance 2544 ข้อ ๕๒(1); MR 33/2535 ข้อ ๖(1): >= 30% of site' },
  O2: { title: 'Residential open space, share of largest floor', source: 'MR 55/2543 ข้อ ๓๓(1): >= 30% of the largest floor area' },
  O3: { title: 'Non-residential open space', source: 'Ordinance 2544 ข้อ ๕๒(2); MR 55/2543 ข้อ ๓๓(2); MR 33/2535 ข้อ ๖(2): >= 10% of site and of largest floor' },
  O4: { title: 'Required open space (binding term)', source: 'Derived: max of Z11, O1-O3 (REGULATORY_MATRIX O4)' },
  O5: { title: 'Actual open space (uncovered ground)', source: 'MR 55/2543 ข้อ ๑, MR 33/2535 ข้อ ๑ ("ที่ว่าง"): no roof or cover; all floors project onto the ground' },
  O6: { title: 'Covered area leaves enough open space', source: 'Derived: covered <= site - required open space (REGULATORY_MATRIX O6)' },
  O8: { title: 'Permeable planted share of open space', source: 'Plan B.E. 2556 ข้อ ๑๖ (๒): >= 50% of open space permeable and planted' },
  S1: { title: 'Road setback, ROW under 6 m', source: 'MR 55/2543 ข้อ ๔๑ ¶1; Ordinance 2544 ข้อ ๕๐ ¶1: 3 m from road centre line' },
  S2: { title: 'Road setback, ROW under 10 m, building over 2 storeys or 8 m', source: 'MR 55/2543 ข้อ ๔๑ ¶2(1); Ordinance 2544 ข้อ ๕๐(1): 6 m from road centre line' },
  S3: { title: 'Road setback, ROW 10-20 m, building over 2 storeys or 8 m', source: 'MR 55/2543 ข้อ ๔๑ ¶2(2); Ordinance 2544 ข้อ ๕๐(2): ROW/10 from road boundary' },
  S4: { title: 'Road setback, ROW over 20 m, building over 2 storeys or 8 m', source: 'MR 55/2543 ข้อ ๔๑ ¶2(3); Ordinance 2544 ข้อ ๕๐(3): 2 m from road boundary' },
  S6: { title: 'Setback from neighbouring land (walls with openings)', source: 'MR 55/2543 ข้อ ๕๐; Ordinance 2544 ข้อ ๕๔: 2 m up to 9 m, 3 m above' },
  S8: { title: 'High-rise or extra-large: 6 m clear of neighbours and roads', source: 'MR 33/2535 ข้อ ๑, ข้อ ๔ (as amended by MR 50/2540)' },
  S12: { title: 'Building size and height class', source: 'MR 33/2535 ข้อ ๑: high-rise >= 23.00 m to roof deck; extra-large >= 10,000 m2 (one building, all floors or one floor)' },
  H1: { title: 'Height envelope (2:1 to the opposite road boundary)', source: 'MR 55/2543 ข้อ ๔๔ ¶1; Ordinance 2544 ข้อ ๔๙: height <= 2 x horizontal distance to the opposite boundary of the nearest public road' },
  H5: { title: 'Height measurement for the 2:1 rule', source: 'MR 55/2543 ข้อ ๔๔ ¶2-3: vertical to the highest part, separate roof constructions excluded' },
  H6: { title: 'Roof-deck height for the 23 m threshold', source: 'MR 33/2535 ข้อ ๑; Ordinance 2544 ข้อ ๕(110)' },
  H8: { title: 'Several roads: stricter reading', source: 'Not stated in the regulation. Engine takes the minimum over all road edges (decision D-3). Literal nearest-road reading not shown' },
  // internal integrity checks (IDs starting with X are not matrix rows)
  X1: { title: 'Geometry integrity', source: 'Engine check: rings simple, inside the plot, no overlap within a floor, floor levels consistent' },
  X2: { title: 'Floor areas add up', source: 'Engine check: total floor area equals the sum of the listed floor areas' },
};

/** Matrix rules deliberately not implemented yet. Each needs a milestone or a reason. */
export const PENDING: Record<string, 'M4' | 'M5' | 'later'> = {
  Z3: 'M4', Z4: 'M4', Z5: 'M4', Z6: 'M4', Z7: 'M4', Z8: 'M4', Z10: 'later', Z12: 'M4', Z13: 'later', Z14: 'later',
  O7: 'M4', S5: 'later', S7: 'M4', S9: 'M4', S10: 'M4', S11: 'M4', S13: 'M4', S14: 'M4', S15: 'later', S16: 'later', S17: 'M4', S18: 'M4',
  H2: 'M4', H3: 'M4', H4: 'later', H7: 'later',
  E1: 'M4', E2: 'M4', E3: 'M4', E4: 'M4', E5: 'M4', E6: 'M4', E7: 'M4', E8: 'M4',
};
/** Matrix rows that are permanent limits of the tool (section F of the matrix). Never produce a Pass. */
export const NOT_MODELLED = ['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7'];

export function cite(id: string): RuleMeta {
  const m = IMPLEMENTED[id];
  if (!m) throw new Error(`rule ${id} is not registered with a source`);
  return m;
}
