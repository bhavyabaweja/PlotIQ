// M4 rules: use gates, fire lane, frontage, road connectivity, permeable capacity, EIA per design, large-building flags.
// Fire-lane geometry, frontage, connectivity and permeable space are separate checks (S9, S18, S10 parts, Z12), never one verdict.
// Interpretations that go beyond the regulation text are listed in docs/DECISION_LOG.md D-31.
import { ringBoundaryToSegDist } from '../geo/exact';
import { a2ToM2, geqScaled } from '../geo/mm';
import type { BuildingClass, CheckResult, Design, Facts, Plot, Status, ZoneState } from '../model/types';
import { buildingLineM, edgeLengthM, fireLane, FIRE_LANE_M, FRONTAGE_STRIP_M, longestFreeRunM, plotPerimeterM } from './access';
import { PROGRAMME, unitsEstimate } from './programme';
import { cite } from './registry';

export interface M4Input { plot: Plot; zone: ZoneState; design: Design; facts: Facts; classes: BuildingClass[]; A2: number; G2: number; O2: number }
export interface M4Output { checks: CheckResult[]; laneA2: number }

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const mk = (ruleId: string, status: Status, message: string, extra: Partial<CheckResult> = {}): CheckResult => {
  const m = cite(ruleId);
  return { ruleId, title: m.title, status, message, citation: m.source, ...extra };
};
/** True when the estimate is within `pct`% below `limit` (so the estimate alone cannot clear it). */
const nearBelow = (v: number, limit: number, pct: number) => v < limit && v >= limit * (1 - pct / 100);
/** Same, but the limit itself counts: for gates where reaching the limit is still allowed (80 rooms). */
const nearAtOrBelow = (v: number, limit: number, pct: number) => v <= limit && v >= limit * (1 - pct / 100);

export const OFFICE_GATE_M2 = 10_000;
export const HOTEL_GATE_ROOMS = 80;

export function m4Checks(inp: M4Input): M4Output {
  const { plot, design, facts, classes } = inp;
  const out: CheckResult[] = [];
  const G = a2ToM2(inp.G2);
  const units = unitsEstimate(design.type, G);
  const roadEdges = plot.edges.map((e, i) => ({ e, i })).filter((x) => x.e.role === 'road');
  const maxRow = Math.max(0, ...roadEdges.map((x) => x.e.rowM ?? 0));

  // ---- use and gates (per design)
  out.push(mk('Z3', 'pass', `${design.type} is not on the Plan's prohibition list for ย.9`));
  if (design.type === 'hotel') {
    const rooms = units;
    const basis = `${rooms} rooms (${PROGRAMME.hotel.label})`;
    if (rooms <= HOTEL_GATE_ROOMS) {
      out.push(nearAtOrBelow(rooms, HOTEL_GATE_ROOMS, 10)
        ? mk('Z4', 'requires_verification', `${basis} is within 10% of the 80-room gate; an estimate cannot clear it. Above 80 rooms the road or station gate applies`, { measured: rooms, limit: HOTEL_GATE_ROOMS, unit: 'rooms' })
        : mk('Z4', 'pass', `${basis}: not above 80 rooms, so no road or station gate`, { measured: rooms, limit: HOTEL_GATE_ROOMS, unit: 'rooms' }));
    } else {
      const bothNo = facts.stationWithin500m === false && facts.roadNetworkQualifies === false;
      const anyYes = facts.stationWithin500m === true || facts.roadNetworkQualifies === true;
      out.push(bothNo
        ? mk('Z4', 'fail', `${basis} is above 80 rooms and the user states neither the station nor the road-network test is met`, { measured: rooms, limit: HOTEL_GATE_ROOMS, unit: 'rooms' })
        : mk('Z4', 'requires_verification', anyYes
          ? `${basis} is above 80 rooms. The user states the gate is met; this tool cannot verify it (no station or road-network data)`
          : `${basis} is above 80 rooms: needs a qualifying road (ข้อ ๓๖) or a station within 500 m (ข้อ ๓๗). Not stated`, { measured: rooms, limit: HOTEL_GATE_ROOMS, unit: 'rooms' }));
      out.push(mk('Z7', 'requires_verification', facts.roadNetworkQualifies === true ? 'User states a qualifying road network exists; not independently verified' : facts.roadNetworkQualifies === false ? 'User states the road-network test is not met' : 'Road-network test is not known; OSM carries no right-of-way'));
    }
  }
  if (design.type === 'office') {
    out.push(G <= OFFICE_GATE_M2
      ? mk('Z6', 'pass', `floor area ${r3(G)} m2 is not above 10,000 m2, so operating area cannot exceed the gate`, { measured: r3(G), limit: OFFICE_GATE_M2, unit: 'm2' })
      : mk('Z6', 'requires_verification', `floor area ${r3(G)} m2 exceeds 10,000 m2; operating area is not modelled. The gate needs a road of ROW >= 16 m (best road entered: ${maxRow} m) or a station`, { measured: r3(G), limit: OFFICE_GATE_M2, unit: 'm2' }));
  }

  // ---- EIA per design (an obligation is not a violation: "applies" is requires_verification)
  if (design.type === 'condo') {
    const trig = units >= 80 || G >= 4000, near = nearBelow(units, 80, 10) || nearBelow(G, 4000, 15);
    out.push(mk('E1', trig || near ? 'requires_verification' : 'pass', trig ? `EIA report required: ${units} estimated units (limit 80) and ${r3(G)} m2 floor area (limit 4,000 m2 usable; floor area used as proxy)` : near ? `close to an EIA threshold: ${units} estimated units, ${r3(G)} m2; the estimate cannot rule it out` : `${units} estimated units and ${r3(G)} m2: below the EIA thresholds (80 units, 4,000 m2)`, { measured: units, limit: 80, unit: 'units' }));
  } else if (design.type === 'hotel') {
    const trig = units >= 80 || G >= 4000, near = nearBelow(units, 80, 10) || nearBelow(G, 4000, 15);
    out.push(mk('E2', trig || near ? 'requires_verification' : 'pass', trig ? `EIA report required: ${units} estimated rooms (limit 80 inclusive) or ${r3(G)} m2 (limit 4,000 m2)` : near ? `close to an EIA threshold: ${units} estimated rooms, ${r3(G)} m2` : `${units} estimated rooms and ${r3(G)} m2: below the EIA thresholds`, { measured: units, limit: 80, unit: 'rooms' }));
  }
  const hAny = classes.some((c) => c.regime === 'H');
  out.push(design.type === 'office' && hAny
    ? mk('E3', 'requires_verification', `a high-rise or extra-large office needs an EIA report${facts.nearRiverOrPark ? ' (also near a river, sea or park)' : ''}`)
    : mk('E3', 'not_applicable', design.type === 'office' ? 'no building of this design is high-rise or extra-large' : `${design.type} designs are covered by E1/E2`));

  // ---- large building, programme, not-modelled groups
  const large = classes.some((c) => a2ToM2(c.totalA2) > 2000 || (c.hTopM >= 15 && a2ToM2(c.totalA2) > 1000));
  out.push(large ? mk('E4', 'requires_verification', 'a large building under MR 55 ข้อ ๑: extra non-geometric rules apply and are not assessed') : mk('E4', 'not_applicable', 'no building exceeds 2,000 m2, or 1,000 m2 at 15 m or more'));
  out.push(design.type === 'condo' ? mk('E5', 'requires_verification', `${units} units is an estimate (${PROGRAMME.condo.label}); unit, bedroom and corridor sizes are not laid out`) : mk('E5', 'not_applicable', 'residential unit minimums apply to condominiums'));
  out.push(mk('E6', 'requires_verification', 'parking, stairs, lifts, corridors, fire systems and egress are not generated by a massing'));
  out.push(mk('E7', 'requires_verification', 'room dimensions, daylight, ventilation, ceiling heights, structure and services are not assessed'));

  // ---- per-building access rules, from each building's own classification
  const ringsOf = (id: string) => design.buildings.find((b) => b.id === id)!.floors.flatMap((f) => f.rings);
  const allRings = design.buildings.flatMap((b) => b.floors.flatMap((f) => f.rings));
  const hRings = classes.filter((c) => c.regime === 'H').flatMap((c) => ringsOf(c.buildingId));
  let laneA2 = 0;
  if (hRings.length) {
    const lane = fireLane(plot, hRings, FIRE_LANE_M, allRings);
    laneA2 = lane.bandA2;
    out.push(lane.capacityOk
      ? mk('S9', 'requires_verification', `a clear ${FIRE_LANE_M} m band of ${r3(a2ToM2(lane.bandA2))} m2 fits around the high-rise or extra-large building${lane.pieces > 1 ? `, but in ${lane.pieces} separate pieces` : ' as one connected loop'}. Space only: a surfaced lane must be designed and confirmed`, { measured: r3(a2ToM2(lane.bandA2)), unit: 'm2' })
      : mk('S9', 'fail', `a ${FIRE_LANE_M} m band around the building would reach ${r3(lane.reachOutsideM)} m outside the plot`, { measured: r3(lane.reachOutsideM), limit: 0, unit: 'm outside' }));
    out.push(mk('S17', 'requires_verification', `the lane (${r3(a2ToM2(lane.bandA2))} m2) is paved and uncovered: it counts as open space but not as permeable planted area; any roadside planted strip (Z13) must lie outside it`, { measured: r3(a2ToM2(lane.bandA2)), unit: 'm2' }));
  }
  for (const cls of classes) {
    const rings = ringsOf(cls.buildingId);
    const b = { buildingId: cls.buildingId };
    const tot = a2ToM2(cls.totalA2);
    if (cls.regime === 'H') {
      // S10 frontage (geometry) and continuity (network fact) are separate checks
      const rowNeed = tot > 30_000 ? 18 : 10;
      const cands = roadEdges.filter((x) => (x.e.rowM ?? 0) >= rowNeed && edgeLengthM(plot, x.i) >= FRONTAGE_STRIP_M - 0.0005);
      out.push(cands.length
        ? mk('S10', 'pass', `plot side ${r3(edgeLengthM(plot, cands[0].i))} m on a road of ROW ${cands[0].e.rowM} m (needs >= 12 m on ROW >= ${rowNeed} m${tot > 30_000 ? ', building area over 30,000 m2' : ''})`, { part: 'frontage', ...b })
        : mk('S10', 'fail', `no plot side of 12 m or more on a public road of ROW >= ${rowNeed} m${tot > 30_000 ? ' (building area over 30,000 m2)' : ''}`, { part: 'frontage', ...b }));
      const second = facts.secondRoadRowM;
      out.push(facts.continuousToSecondRoad === true
        ? (second !== undefined && second < rowNeed ? mk('S10', 'fail', `the second road's ROW ${second} m is below ${rowNeed} m`, { part: 'continuity', ...b }) : mk('S10', 'requires_verification', `the user states the frontage road continues to a second public road${second !== undefined ? ` of ROW ${second} m` : ''}; not independently verified`, { part: 'continuity', ...b }))
        : facts.continuousToSecondRoad === false ? mk('S10', 'fail', 'the user states the frontage road does not continue to a second public road', { part: 'continuity', ...b })
        : mk('S10', 'requires_verification', 'continuity of the frontage road to a second public road is a network fact; OSM cannot decide it. Not stated', { part: 'continuity', ...b }));
      // S18: free stretch of the frontage edge
      if (cands.length) {
        let best = 0;
        for (const c of cands) best = Math.max(best, longestFreeRunM(plot, c.i, rings, FIRE_LANE_M));
        out.push(best >= FRONTAGE_STRIP_M - 0.005
          ? mk('S18', 'pass', `${r3(best)} m of the frontage edge stays at least 6 m clear of the building (needs 12 m) and leads to the lane`, { measured: r3(best), limit: FRONTAGE_STRIP_M, unit: 'm', ...b })
          : mk('S18', 'fail', `only ${r3(best)} m of the frontage edge stays 6 m clear of the building; fire engines need 12 m`, { measured: r3(best), limit: FRONTAGE_STRIP_M, unit: 'm', ...b }));
      } else out.push(mk('S18', 'not_applicable', 'no qualifying frontage (see S10)', b));
      out.push(geqScaled(10 * inp.A2, 1, cls.totalA2, 1) ? mk('S11', 'pass', `building floor area ${r3(tot)} m2 is within 10 x site area (${r3(10 * a2ToM2(inp.A2))} m2)`, b) : mk('S11', 'fail', `building floor area ${r3(tot)} m2 exceeds 10 x site area`, b));
      out.push(mk('E8', 'requires_verification', 'no basement is modelled; any basement must also keep 6 m clear of the plot boundary', b));
    }
    // S14 building line along the road (all buildings)
    if (roadEdges.length) {
      const per = plotPerimeterM(plot);
      let best = 0;
      for (const x of roadEdges) best = Math.max(best, buildingLineM(plot, x.i, rings));
      out.push(best > per / 8 + 1e-9
        ? mk('S14', 'pass', `${r3(best)} m of building within 20 m of the road, more than 1/8 of the ${r3(per)} m perimeter (${r3(per / 8)} m)`, { measured: r3(best), limit: r3(per / 8), unit: 'm', ...b })
        : mk('S14', 'fail', `${r3(best)} m of building within 20 m of the road; must exceed 1/8 of the ${r3(per)} m perimeter (${r3(per / 8)} m)`, { measured: r3(best), limit: r3(per / 8), unit: 'm', ...b }));
    }
  }
  out.push(roadEdges.length ? mk('S13', 'not_applicable', 'the plot has a public road frontage') : mk('S13', 'requires_verification', 'no plot side is marked as a public road: the 6 m or 12 m front open space and the 6 m road link are not modelled'));

  // ---- O7 open space around buildings, S7 spacing
  for (const cls of classes) {
    const need = cls.hTopM > 15 ? 2 : 1;
    let m = Infinity;
    for (const r of ringsOf(cls.buildingId)) for (let i = 0; i < plot.ring.length; i++) m = Math.min(m, ringBoundaryToSegDist(r, plot.ring[i], plot.ring[(i + 1) % plot.ring.length]));
    out.push(m >= need - 0.0005 ? mk('O7', 'pass', `${r3(m)} m clear of the plot boundary (needs ${need} m for ${cls.hTopM > 15 ? 'a building over 15 m' : 'up to 15 m'})`, { measured: r3(m), limit: need, unit: 'm', buildingId: cls.buildingId }) : mk('O7', 'fail', `${r3(m)} m clear of the plot boundary; needs ${need} m`, { measured: r3(m), limit: need, unit: 'm', buildingId: cls.buildingId }));
  }
  const masses = design.buildings.flatMap((b) => {
    const top = classes.find((c) => c.buildingId === b.id)!.hTopM;
    // separate rings on one floor are separate masses
    return b.floors.flatMap((f) => f.rings.map((r, k) => ({ id: b.id, key: `${b.id}/${f.level}/${k}`, r, top })));
  });
  let gap = Infinity, gapH = 0;
  for (let i = 0; i < masses.length; i++) for (let j = i + 1; j < masses.length; j++) {
    if (masses[i].id === masses[j].id && masses[i].key.split('/')[1] !== masses[j].key.split('/')[1]) continue; // stacked floors of one building
    let d = Infinity;
    const A = masses[i].r, B = masses[j].r;
    for (let a = 0; a < A.length; a++) d = Math.min(d, ringBoundaryToSegDist(B, A[a], A[(a + 1) % A.length]));
    if (d < gap) { gap = d; gapH = Math.max(masses[i].top, masses[j].top); }
  }
  if (gap < Infinity) {
    const need = gapH > 15 ? 2 : 1;
    out.push(gap >= need - 0.0005 ? mk('O7', 'pass', `${r3(gap)} m between separate masses (needs ${need} m)`, { part: 'between-buildings', measured: r3(gap), limit: need, unit: 'm' }) : mk('O7', 'fail', `${r3(gap)} m between separate masses; needs ${need} m`, { part: 'between-buildings', measured: r3(gap), limit: need, unit: 'm' }));
    out.push(mk('S7', 'requires_verification', 'more than one mass on the plot: the 4/5/6 m spacing tiers of MR 55 ข้อ ๔๘ are not assessed'));
  } else out.push(mk('S7', 'not_applicable', 'one building mass on the plot'));

  // ---- Z12 permeable capacity next to the lane
  const Oact2 = inp.O2;
  const permAvail2 = Oact2 - laneA2;
  const capOk = geqScaled(permAvail2, 2, Oact2, 1); // 2 * available >= actual open space
  out.push(capOk
    ? mk('Z12', 'requires_verification', `${r3(a2ToM2(permAvail2))} m2 of the ${r3(a2ToM2(Oact2))} m2 open space is not needed for the fire lane; at least ${r3(a2ToM2(Oact2) / 2)} m2 must be planted. Planting is not designed`, { measured: r3(a2ToM2(permAvail2)), limit: r3(a2ToM2(Oact2) / 2), unit: 'm2' })
    : mk('Z12', 'fail', `the fire lane takes ${r3(a2ToM2(laneA2))} m2 of the ${r3(a2ToM2(Oact2))} m2 open space; only ${r3(a2ToM2(permAvail2))} m2 is left for planting, below the 50% needed (${r3(a2ToM2(Oact2) / 2)} m2)`, { measured: r3(a2ToM2(permAvail2)), limit: r3(a2ToM2(Oact2) / 2), unit: 'm2' }));
  return { checks: out, laneA2 };
}
