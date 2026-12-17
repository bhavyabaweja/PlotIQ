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
  // ---- M4: use gates, access, fire lane, EIA, large-building flags
  Z3: { title: 'Building type permitted in ย.9', source: 'Plan B.E. 2556 ข้อ ๑๖ list (๑)-(๒๙): condo, hotel and office are not on the prohibition list' },
  Z4: { title: 'Hotel of more than 80 rooms: road or station gate', source: 'Plan B.E. 2556 ข้อ ๑๖ (๘), ข้อ ๓๖, ข้อ ๓๗. More than 80 rooms (strictly); not decided by ROW width alone' },
  Z6: { title: 'Office of more than 10,000 m2 operating area: gate', source: 'Plan B.E. 2556 ข้อ ๑๖ (๑๐); operating area is not modelled, floor area is used as an upper bound' },
  Z7: { title: 'Road-network qualification for gate exceptions (user-confirmed)', source: 'Plan B.E. 2556 ข้อ ๓๖ (๑)-(๔): a network test; OSM has no right-of-way, so only the user can state it' },
  Z12: { title: 'Permeable planted space still possible beside the fire lane', source: 'Plan B.E. 2556 ข้อ ๑๖ (๒): >= 50% of open space permeable and planted; MR 33/2535 ข้อ ๓ lane is paved (S17)' },
  O7: { title: 'Open space around buildings (1 m up to 15 m, 2 m above)', source: 'Bangkok Building Ordinance 2544 ข้อ ๕๕' },
  S7: { title: 'Spacing between buildings on one plot', source: 'MR 55/2543 ข้อ ๔๘(1)-(3): 4/5/6 m by height tier; tiers are not assessed' },
  S9: { title: 'Fire lane: clear 6 m band around a high-rise or extra-large building', source: 'MR 33/2535 ข้อ ๓: surfaced road >= 6.00 m wide, free of cover, around the building. Geometric capacity only' },
  S10: { title: 'High-rise or extra-large: 12 m frontage on a road of ROW >= 10 m, continuous to a second road', source: 'MR 33/2535 ข้อ ๒: both roads >= 18 m if building area exceeds 30,000 m2. Continuity is a network fact supplied by the user' },
  S11: { title: 'High-rise or extra-large: FAR <= 10', source: 'MR 33/2535 ข้อ ๕ (never binds under ย.9 FAR 7)' },
  S13: { title: 'Plot without a public road frontage', source: 'Bangkok Building Ordinance 2544 ข้อ ๕๒(6): front open space and a 6 m road link are not modelled' },
  S14: { title: 'Building line along the road (more than 1/8 of the perimeter, within 20 m of the road)', source: 'Bangkok Building Ordinance 2544 ข้อ ๕๓. Reading: width of the part of the building within 20 m of the road edge, projected on the edge' },
  S17: { title: 'Fire lane is paved: counts as open space, not as permeable area', source: 'MR 33/2535 ข้อ ๓; Plan B.E. 2556 ข้อ ๑๖ (๒), ข้อ ๔๐' },
  S18: { title: 'Fire-engine entry: 12 m of frontage kept clear and leading to the lane', source: 'MR 33/2535 ข้อ ๒, ๓. Reading: a stretch of the frontage edge >= 12 m that stays >= 6 m from the building' },
  E1: { title: 'EIA, condominium (units or usable area)', source: 'MNRE notification B.E. 2566, Annex 4 ลำดับ ๓๑: >= 80 units or >= 4,000 m2 usable area. Units estimated; floor area used as a proxy' },
  E2: { title: 'EIA, hotel (rooms or usable area)', source: 'MNRE notification B.E. 2566, Annex 4 ลำดับ ๓๐: >= 80 rooms (inclusive) or >= 4,000 m2 usable area. Rooms estimated' },
  E3: { title: 'EIA, high-rise or extra-large office', source: 'MNRE notification B.E. 2566, Annex 4 ลำดับ ๒๗: office buildings that are high-rise or extra-large. Location tests are user facts' },
  E4: { title: 'Large building (MR 55 definition)', source: 'MR 55/2543 ข้อ ๑: area > 2,000 m2, or height >= 15 m with area > 1,000 m2. Its extra rules are not assessed' },
  E5: { title: 'Residential unit and room minimums', source: 'MR 55/2543 ข้อ ๑๙, ๒๐, ๒๑. The massing does not lay out rooms; never a pass' },
  E6: { title: 'Parking, stairs, lifts, corridors, fire systems, egress', source: 'Not modelled by a massing tool; never a pass' },
  E7: { title: 'Room dimensions, daylight, ventilation, ceiling heights, structure and services', source: 'MR 55/2543 various; MR 33/2535 ข้อ ๗-๑๐. Not modelled' },
  E8: { title: 'Basements inside the 6 m clear zone', source: 'MR 33/2535 ข้อ ๔. No basement is modelled' },
  // internal integrity checks (IDs starting with X are not matrix rows)
  X1: { title: 'Geometry integrity', source: 'Engine check: rings simple, inside the plot, no overlap within a floor, floor levels consistent' },
  X2: { title: 'Floor areas add up', source: 'Engine check: total floor area equals the sum of the listed floor areas' },
};

/** Matrix rules deliberately not implemented yet. Each needs a milestone or a reason. */
export const PENDING: Record<string, 'later'> = {
  Z5: 'later', Z8: 'later', Z10: 'later', Z13: 'later', Z14: 'later',
  S5: 'later', S15: 'later', S16: 'later',
  H2: 'later', H3: 'later', H4: 'later', H7: 'later',
};
/** Matrix rows that are permanent limits of the tool (section F of the matrix). Never produce a Pass. */
export const NOT_MODELLED = ['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7'];

export function cite(id: string): RuleMeta {
  const m = IMPLEMENTED[id];
  if (!m) throw new Error(`rule ${id} is not registered with a source`);
  return m;
}
