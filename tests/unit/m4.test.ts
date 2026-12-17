import { describe, it, expect } from 'vitest';
import { unitsEstimate } from '../../src/engine/rules/programme';
import { fireLane } from '../../src/engine/rules/access';
import { plotOf, rect, NB, road, prism, designOf, runBoth, pick } from '../builders';
import type { Design } from '../../src/engine/model/types';

const southRoad = (w = 60, d = 60, row = 16) => plotOf(rect(0, 0, w, d), [road(row), NB, NB, NB]);
const tower = (x0: number, y0: number, x1: number, y1: number, floors = 8, type: Design['type'] = 'condo') => designOf(type, [prism('t', [rect(x0, y0, x1, y1)], floors)]);

describe('S9 fire lane, Z12 permeable capacity and S17: checked separately', () => {
  const plot = southRoad();
  it('a tower 6.01 m inside the plot leaves room for the 6 m band; its area matches the hand calculation', () => {
    const d = tower(6.01, 6.01, 53.99, 53.99);
    const rep = runBoth(plot, d);
    const s9 = pick(rep.checks, 'S9')!;
    expect(s9.status).toBe('requires_verification'); // space exists; a surfaced lane is not designed
    // band = rounded rectangle: perimeter x 6 + pi x 36, here with a 47.98 m square
    const exact = 4 * 47.98 * 6 + Math.PI * 36;
    expect(s9.measured!).toBeGreaterThan(exact - 0.5); expect(s9.measured!).toBeLessThan(exact + 3); // circumscribed polygon overestimates slightly
  });
  it('the lane consumes the open space, so permeable planting becomes impossible: Z12 fails while S9 itself does not', () => {
    const rep = runBoth(plot, tower(6.01, 6.01, 53.99, 53.99));
    expect(pick(rep.checks, 'Z12')!.status).toBe('fail');
    expect(pick(rep.checks, 'S17')!.status).toBe('requires_verification');
    expect(rep.checks.filter((c) => c.status === 'fail').map((c) => c.ruleId)).toEqual(['Z12']);
  });
  it('a tower 5.8 m from the plot boundary fails S9 and both S8 edges; the validator agrees', () => {
    const rep = runBoth(plot, tower(5.8, 6.2, 54.2, 53.8));
    expect(pick(rep.checks, 'S9')!.status).toBe('fail');
    expect(rep.checks.filter((c) => c.ruleId === 'S8' && c.status === 'fail').length).toBeGreaterThanOrEqual(2);
  });
  it('a low-rise building has no fire lane: S9 and S17 are not emitted, Z12 only needs 50% of the open space', () => {
    const rep = runBoth(plot, tower(5, 5, 55, 55, 2));
    expect(pick(rep.checks, 'S9')).toBeUndefined();
    expect(pick(rep.checks, 'Z12')!.status).toBe('requires_verification');
  });
  it('lane area on a convex footprint equals perimeter x 6 + 36 pi to within the circumscription gap', () => {
    const lane = fireLane(plot, [rect(20, 20, 40, 40)]);
    expect(lane.bandA2 / 2e6).toBeGreaterThan(80 * 6 + 36 * Math.PI - 0.1); expect(lane.bandA2 / 2e6).toBeLessThan(80 * 6 + 36 * Math.PI + 1.5);
    expect(lane.pieces).toBe(1);
  });
});

describe('S10 frontage and continuity are separate checks', () => {
  const mk = (w: number, row: number) => plotOf(rect(0, 0, w, 60), [road(row), NB, NB, NB]);
  const d = (w: number) => tower(6.01, 6.01, w - 6.01, 53.99);
  it('plot side 11.99 m fails, 12.00 m passes the frontage part (ROW 16)', () => {
    // a 12 m wide plot cannot hold a 6 m setback tower, so only the frontage check is read; the validator must still agree
    expect(pick(runBoth(mk(11.99, 16), tower(6.0, 6.0, 6.5, 6.5)).checks, 'S10', { part: 'frontage' })!.status).toBe('fail');
    expect(pick(runBoth(mk(12, 16), tower(6.0, 6.0, 6.5, 6.5)).checks, 'S10', { part: 'frontage' })!.status).toBe('pass');
  });
  it('ROW 9.99 m fails, 10 m passes', () => {
    expect(pick(runBoth(mk(40, 9.99), d(40)).checks, 'S10', { part: 'frontage' })!.status).toBe('fail');
    expect(pick(runBoth(mk(40, 10), d(40)).checks, 'S10', { part: 'frontage' })!.status).toBe('pass');
  });
  it('building area over 30,000 m2 needs ROW 18 m on both roads', () => {
    const big = plotOf(rect(0, 0, 200, 200), [road(16), NB, NB, NB]);
    const dd = designOf('office', [prism('b', [rect(20, 20, 180, 120)], 2)]); // 2 x 16,000 = 32,000 m2, extra-large
    expect(pick(runBoth(big, dd).checks, 'S10', { part: 'frontage' })!.status).toBe('fail');
    const big18 = plotOf(rect(0, 0, 200, 200), [road(18), NB, NB, NB]);
    expect(pick(runBoth(big18, dd).checks, 'S10', { part: 'frontage' })!.status).toBe('pass');
  });
  it('continuity to a second road: unknown and user-confirmed both require verification; denied or too narrow fails', () => {
    const p = mk(40, 16), dd = d(40);
    const part = (f: object) => pick(runBoth(p, dd, f).checks, 'S10', { part: 'continuity' })!;
    expect(part({}).status).toBe('requires_verification');
    expect(part({ continuousToSecondRoad: true }).status).toBe('requires_verification');
    expect(part({ continuousToSecondRoad: true }).message).toMatch(/not independently verified/);
    expect(part({ continuousToSecondRoad: false }).status).toBe('fail');
    expect(part({ continuousToSecondRoad: true, secondRoadRowM: 9 }).status).toBe('fail');
  });
  it('a low-rise building is not held to S10', () => {
    expect(pick(runBoth(mk(40, 6), tower(5, 5, 35, 35, 2)).checks, 'S10')).toBeUndefined();
  });
});

describe('S18 entry strip: a tower placed across the frontage fails', () => {
  const plot = plotOf(rect(0, 0, 30, 80), [road(16), NB, NB, NB]);
  it('building 5 m from a 30 m frontage blocks all but two 4.7 m stretches: fails', () => {
    const rep = runBoth(plot, tower(8, 5, 22, 40));
    const s18 = pick(rep.checks, 'S18')!;
    expect(s18.status).toBe('fail'); expect(s18.measured!).toBeLessThan(5);
  });
  it('the same building 6.2 m back leaves the whole frontage free', () => {
    const rep = runBoth(plot, tower(8, 6.2, 22, 40));
    expect(pick(rep.checks, 'S18')!.status).toBe('pass'); expect(pick(rep.checks, 'S18')!.measured!).toBeCloseTo(30, 1);
  });
  it('a building that blocks the middle of a long frontage still leaves 12 m on one side: passes', () => {
    const wide = plotOf(rect(0, 0, 70, 80), [road(16), NB, NB, NB]);
    const rep = runBoth(wide, tower(6.2, 5, 30, 40)); // blocked up to x ~ 33.3; right side free run = 36.7
    expect(pick(rep.checks, 'S18')!.status).toBe('pass');
  });
});

describe('S14 building line along the road', () => {
  const plot = southRoad(60, 60, 12); // perimeter 240: more than 30 m
  const low = (x0: number, x1: number, y0 = 3) => designOf('office', [prism('b', [rect(x0, y0, x1, y0 + 10)], 1)]);
  it('30.0 m of building line fails (must exceed), 30.5 m passes', () => {
    expect(pick(runBoth(plot, low(5, 35)).checks, 'S14')!.status).toBe('fail');
    expect(pick(runBoth(plot, low(5, 35.5)).checks, 'S14')!.status).toBe('pass');
  });
  it('a building whose near edge is more than 20 m from the road has no building line', () => {
    const rep = runBoth(plot, low(5, 55, 21));
    expect(pick(rep.checks, 'S14')!.status).toBe('fail'); expect(pick(rep.checks, 'S14')!.measured).toBe(0);
  });
  it('a building front exactly 20 m from the road counts as within 20 m; 20.01 m does not', () => {
    expect(pick(runBoth(plot, low(5, 50, 20)).checks, 'S14')!.status).toBe('pass');
    expect(pick(runBoth(plot, low(5, 50, 20.01)).checks, 'S14')!.status).toBe('fail');
  });
  it('a building partly inside the 20 m band counts only the part inside', () => {
    // footprint is a triangle: only the lower part is within 20 m
    // apex toward the road: the full width is 50 m (would pass) but within 20 m of the road (y <= 20) it is 50 x 10/30 = 16.67 m
    const d = designOf('office', [prism('b', [[[5, 40], [55, 40], [30, 10]]], 1)]);
    const rep = runBoth(plot, d);
    expect(pick(rep.checks, 'S14')!.measured!).toBeCloseTo(16.667, 2); expect(pick(rep.checks, 'S14')!.status).toBe('fail');
  });
  it('a plot with no road side: S14 is not emitted and S13 asks for verification', () => {
    const rep = runBoth(plotOf(rect(0, 0, 60, 60)), low(5, 35));
    expect(pick(rep.checks, 'S14')).toBeUndefined(); expect(pick(rep.checks, 'S13')!.status).toBe('requires_verification');
  });
});

describe('hotel gate (Z4) and EIA (E1/E2/E3) are evaluated for each design', () => {
  const plot = plotOf(rect(0, 0, 200, 200), [road(16), NB, NB, NB]);
  const areaFor = (rooms: number) => Math.ceil(((rooms * 32) / 0.65) * 100) / 100 + 0.01;
  const hotel = (rooms: number) => { const a = areaFor(rooms); const w = 50; return designOf('hotel', [prism('h', [rect(10, 10, 10 + w, 10 + a / w)], 1)]); };
  it('estimate arithmetic', () => {
    expect(unitsEstimate('hotel', areaFor(80))).toBe(80); expect(unitsEstimate('hotel', areaFor(81))).toBe(81); expect(unitsEstimate('condo', 3500)).toBe(80); expect(unitsEstimate('office', 9000)).toBe(0);
  });
  it('up to 71 estimated rooms: no gate; 72 to 80: within 10% of the gate, an estimate cannot clear it; 81: gate applies', () => {
    expect(pick(runBoth(plot, hotel(71)).checks, 'Z4')!.status).toBe('pass');
    expect(pick(runBoth(plot, hotel(72)).checks, 'Z4')!.status).toBe('requires_verification');
    expect(pick(runBoth(plot, hotel(80)).checks, 'Z4')!.message).toMatch(/within 10%/);
    expect(pick(runBoth(plot, hotel(81)).checks, 'Z4')!.message).toMatch(/above 80 rooms/);
    expect(pick(runBoth(plot, hotel(71)).checks, 'Z7')).toBeUndefined();
    expect(pick(runBoth(plot, hotel(81)).checks, 'Z7')!.status).toBe('requires_verification');
  });
  it('above 80 rooms: fails only if the user denies both the station and the road test; a user "yes" is still not a pass', () => {
    const d = hotel(120);
    expect(pick(runBoth(plot, d, { stationWithin500m: false, roadNetworkQualifies: false }).checks, 'Z4')!.status).toBe('fail');
    expect(pick(runBoth(plot, d, { stationWithin500m: true }).checks, 'Z4')!.status).toBe('requires_verification');
    expect(pick(runBoth(plot, d, { stationWithin500m: true }).checks, 'Z4')!.message).toMatch(/cannot verify/);
    expect(pick(runBoth(plot, d, { stationWithin500m: false }).checks, 'Z4')!.status).toBe('requires_verification');
  });
  it('EIA depends on the design: a small and a large condo on the same plot differ; the same floor area differs by type', () => {
    const small = designOf('condo', [prism('c', [rect(10, 10, 40, 30)], 2)]); // 1,200 m2
    const large = designOf('condo', [prism('c', [rect(10, 10, 40, 30)], 8)]); // 4,800 m2
    expect(pick(runBoth(plot, small).checks, 'E1')!.status).toBe('pass');
    expect(pick(runBoth(plot, large).checks, 'E1')!.status).toBe('requires_verification');
    expect(pick(runBoth(plot, large).checks, 'E1')!.message).toMatch(/EIA report required/);
    expect(pick(runBoth(plot, large).checks, 'E2')).toBeUndefined();
    const hot = designOf('hotel', [prism('c', [rect(10, 10, 40, 30)], 8)]);
    expect(pick(runBoth(plot, hot).checks, 'E2')!.message).toMatch(/EIA report required/); expect(pick(runBoth(plot, hot).checks, 'E1')).toBeUndefined();
  });
  it('the 80-unit threshold itself: 79 estimated units is "close to", 80 is "required" (inclusive), judged on units not area', () => {
    const condo = (m2: number) => designOf('condo', [prism('c', [rect(10, 10, 60, 10 + m2 / 50)], 1)]);
    const at = (m2: number) => pick(runBoth(plot, condo(m2)).checks, 'E1')!;
    expect(unitsEstimate('condo', 3500)).toBe(80); expect(unitsEstimate('condo', 3498)).toBe(79);
    expect(at(3500).message).toMatch(/EIA report required/); expect(at(3498).message).toMatch(/close to/);
  });
  it('near an EIA threshold the estimate cannot rule it out (15% of 4,000 m2)', () => {
    const near = designOf('condo', [prism('c', [rect(10, 10, 35, 32)], 6)]); // 3,300 m2, 75 estimated units
    const r = pick(runBoth(plot, near).checks, 'E1')!; expect(r.status).toBe('requires_verification'); expect(r.message).toMatch(/close to/);
  });
  it('E3: a high-rise office needs EIA; a low-rise office and a high-rise condo do not use E3', () => {
    const p = southRoad(60, 60, 16);
    expect(pick(runBoth(p, tower(6.01, 6.01, 53.99, 53.99, 8, 'office')).checks, 'E3')!.status).toBe('requires_verification');
    expect(pick(runBoth(p, tower(5, 5, 55, 55, 2, 'office')).checks, 'E3')!.status).toBe('not_applicable');
    expect(pick(runBoth(p, tower(6.01, 6.01, 53.99, 53.99, 8, 'condo')).checks, 'E3')!.status).toBe('not_applicable');
  });
  it('office gate: 10,000 m2 passes, 10,000.01 m2 requires verification', () => {
    const big = plotOf(rect(0, 0, 200, 200), [road(16), NB, NB, NB]);
    expect(pick(runBoth(big, designOf('office', [prism('o', [rect(20, 20, 120, 120)], 1)])).checks, 'Z6')!.status).toBe('pass');
    expect(pick(runBoth(big, designOf('office', [prism('o', [rect(20, 20, 120, 120.001)], 1)])).checks, 'Z6')!.status).toBe('requires_verification');
  });
});

describe('classification is per building: two buildings on one plot', () => {
  it('only the tall building gets the fire-lane, frontage and S8 checks; the low one keeps 3 m', () => {
    const plot = plotOf(rect(0, 0, 120, 80), [road(16), NB, NB, NB]);
    const d = designOf('office', [prism('tall', [rect(10, 10, 40, 40)], 8), prism('low', [rect(70, 10, 100, 30)], 2)]);
    const rep = runBoth(plot, d);
    expect(pick(rep.checks, 'S18', { buildingId: 'tall' })).toBeDefined(); expect(pick(rep.checks, 'S18', { buildingId: 'low' })).toBeUndefined();
    expect(pick(rep.checks, 'S8', { buildingId: 'tall', edge: 3 })!.limit).toBe(6);
    expect(pick(rep.checks, 'S6', { buildingId: 'low', edge: 2 })!.limit).toBe(2);
    expect(pick(rep.checks, 'S7')!.status).toBe('requires_verification');
  });
});

describe('O7 open space around buildings', () => {
  const plot = plotOf(rect(0, 0, 100, 60), [road(16), NB, NB, NB]);
  const two = (gap: number) => designOf('office', [prism('a', [rect(5, 5, 30, 40)], 2), prism('b', [rect(30 + gap, 5, 60, 40)], 2)]);
  it('0.99 m between buildings fails, 1.00 m passes (up to 15 m)', () => {
    expect(pick(runBoth(plot, two(0.99)).checks, 'O7', { part: 'between-buildings' })!.status).toBe('fail');
    expect(pick(runBoth(plot, two(1)).checks, 'O7', { part: 'between-buildings' })!.status).toBe('pass');
  });
  it('over 15 m needs 2 m', () => {
    const tall = (gap: number) => designOf('office', [prism('a', [rect(10, 10, 30, 40)], 6), prism('b', [rect(30 + gap, 10, 55, 40)], 6)]);
    expect(pick(runBoth(plot, tall(1.5)).checks, 'O7', { part: 'between-buildings' })!.status).toBe('fail');
    expect(pick(runBoth(plot, tall(2)).checks, 'O7', { part: 'between-buildings' })!.status).toBe('pass');
  });
});

describe('not-modelled groups are never a pass', () => {
  it('E5, E6, E7, E8 and E4', () => {
    const p = southRoad(60, 60, 16);
    const rep = runBoth(p, tower(6.01, 6.01, 53.99, 53.99));
    for (const id of ['E5', 'E6', 'E7', 'E8', 'E4']) expect(pick(rep.checks, id)!.status, id).toBe('requires_verification');
  });
});
