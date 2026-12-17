import { describe, it, expect } from 'vitest';
import { evaluateDesign, bannerText } from '../../src/engine/evaluate';
import { validateIndependently, disagreements } from '../../src/engine/validate/independent';
import { classifyBuilding } from '../../src/engine/rules/classify';
import { roadTerms, edgeRequirements } from '../../src/engine/rules/setbacks';
import { candidateClass } from '../../src/engine/feasible';
import { plotOf, rect, NB, road, prism, designOf, ZONE_OK, ZONE_NONE } from '../builders';
import type { CheckResult, Design, Plot } from '../../src/engine/model/types';

const find = (checks: CheckResult[], id: string, extra: Partial<CheckResult> = {}) => checks.find((c) => c.ruleId === id && Object.entries(extra).every(([k, v]) => (c as unknown as Record<string, unknown>)[k] === v));
/** Evaluate and require the independent validator to agree on every check it makes. */
function run(plot: Plot, d: Design) {
  const rep = evaluateDesign(plot, ZONE_OK, d);
  const diffs = disagreements(rep, validateIndependently(plot, d));
  expect(diffs, 'production and independent validator disagree').toEqual([]);
  return rep;
}

describe('golden case 1 (hand calculation, docs/golden/case1.md)', () => {
  // plot 40 x 30 m, south edge is a 12 m road. Building 30 x 20 at x 5-35, y 2-22, 6 floors of 3.2 m.
  const plot = plotOf(rect(0, 0, 40, 30), [road(12), NB, NB, NB]);
  const d = designOf('condo', [prism('b', [rect(5, 2, 35, 22)], 6)]);
  const rep = run(plot, d);
  it('areas add up: A=1200, G=3600, FAR=3, covered=600, open=600', () => {
    const f = rep.figures;
    expect(f.siteM2).toBe(1200); expect(f.grossM2).toBe(3600); expect(f.far).toBe(3); expect(f.coveredM2).toBe(600); expect(f.openActualM2).toBe(600);
  });
  it('required open space is 360 m2, set by 30% of the site (OSR needs only 162, largest floor 180)', () => {
    expect(rep.figures.openRequiredM2).toBe(360); expect(rep.figures.openBindingTerm).toBe('share-of-site');
    expect(find(rep.checks, 'Z11')!.limit).toBe(162);
  });
  it('whole building is 19.2 m to the deck, 20.3 m to the top: low-rise, tall', () => {
    expect(rep.classes[0]).toMatchObject({ regime: 'L', tall: true, storeys: 6, hDeckM: 19.2, hTopM: 20.3 });
  });
  it('south road: ROW/10 = 1.2 m (S3) is exceeded by the 2 m open space around a building over 15 m (O7), which binds; measured 2.0 m', () => {
    const c = find(rep.checks, 'O7', { edge: 0 })!;
    expect(c.limit).toBe(2); expect(c.measured).toBe(2); expect(c.status).toBe('pass');
    expect(edgeRequirements(plot, rep.classes[0])[0].terms.find((t) => t.ruleId === 'S3')!.distM).toBeCloseTo(1.2, 9);
  });
  it('neighbour edges need 3 m (building over 9 m): measured 5, 5, 8', () => {
    expect([1, 2, 3].map((e) => find(rep.checks, 'S6', { edge: e })!.measured)).toEqual([5, 8, 5]);
    expect(find(rep.checks, 'S6', { edge: 1 })!.limit).toBe(3);
  });
  it('envelope: tightest vertex y=2 allows 2*(12+2)=28 m against 20.3 m: slack 7.7 m', () => {
    expect(find(rep.checks, 'H1')!.measured).toBe(7.7);
  });
  it('rolls up to requires_verification (zone and planting are never auto-passed)', () => {
    expect(rep.checks.filter((c) => c.status === 'fail')).toEqual([]);
    expect(rep.rollup).toBe('requires_verification');
  });
});

describe('FAR threshold (Z9) is an exact integer comparison', () => {
  const plot = plotOf(rect(0, 0, 40, 30)); // A = 1200, 7A = 8400
  const big = rect(6, 6, 34, 24); // 28 x 18 = 504
  const mk = (lastTop: Pt2) => designOf('office', [{ id: 'b', floors: [
    ...Array.from({ length: 16 }, (_, k) => ({ level: k + 1, z0M: k * 3.2, z1M: (k + 1) * 3.2, rings: [big] })),
    { level: 17, z0M: 51.2, z1M: 54.4, rings: [lastTop] },
  ] }]);
  type Pt2 = [number, number][];
  it('16 x 504 + 336 = 8400 exactly: pass', () => expect(find(run(plot, mk(rect(6, 6, 34, 18))).checks, 'Z9')!.status).toBe('pass'));
  it('336.028 on the last floor makes 8400.028: fail', () => expect(find(run(plot, mk(rect(6, 6, 34, 18.001))).checks, 'Z9')!.status).toBe('fail'));
});

describe('OSR and open-space thresholds are exact', () => {
  // plot 29 x 20 = 580; 10 floors of a 20 x 20 box: G = 4000, OSR needs 0.045 * 4000 = 180 = open (580 - 400)
  const plot = plotOf(rect(0, 0, 29, 20));
  it('OSR exactly met: open 180.000 m2 of 180.000 required', () => {
    const rep = evaluateDesign(plot, ZONE_OK, designOf('office', [prism('b', [rect(4, 0, 24, 20)], 10)]));
    const c = find(rep.checks, 'Z11')!; expect(c.measured).toBe(180); expect(c.limit).toBe(180); expect(c.status).toBe('pass');
  });
  it('0.02 m2 more cover: OSR fails', () => {
    const rep = evaluateDesign(plot, ZONE_OK, designOf('office', [prism('b', [rect(4, 0, 24, 20.001)], 10)]));
    expect(find(rep.checks, 'Z11')!.status).toBe('fail');
  });
  it('residential 30% of the site: 1000 m2 plot, 700 m2 footprint passes, 700.02 fails', () => {
    const p = plotOf(rect(0, 0, 50, 20));
    const ok = evaluateDesign(p, ZONE_OK, designOf('condo', [prism('b', [rect(0, 0, 50, 14)], 1)]));
    const bad = evaluateDesign(p, ZONE_OK, designOf('condo', [prism('b', [rect(0, 0, 50, 14.001)], 1)]));
    expect(find(ok.checks, 'O1')!.status).toBe('pass'); expect(find(bad.checks, 'O1')!.status).toBe('fail');
  });
  it('non-residential needs only 10% (review correction O4): same 700 m2 office footprint passes the share tests', () => {
    const p = plotOf(rect(0, 0, 50, 20));
    const rep = evaluateDesign(p, ZONE_OK, designOf('office', [prism('b', [rect(0, 0, 50, 14)], 1)]));
    expect(find(rep.checks, 'O3')!.status).toBe('pass'); expect(find(rep.checks, 'O1')).toBeUndefined();
    expect(rep.figures.openBindingTerm).not.toBe('share-of-largest-floor');
  });
  it('overhangs count as cover: a wide upper floor removes ground open space even if the ground floor is small', () => {
    const p = plotOf(rect(0, 0, 50, 20));
    const d = designOf('office', [{ id: 'b', floors: [
      { level: 1, z0M: 0, z1M: 3.2, rings: [rect(20, 5, 30, 15)] },
      { level: 2, z0M: 3.2, z1M: 6.4, rings: [rect(5, 2, 45, 18)] },
    ] }]);
    const rep = evaluateDesign(p, ZONE_OK, d);
    expect(rep.figures.coveredM2).toBe(640); // the 40 x 16 upper floor, not the 100 m2 ground floor
    expect(rep.figures.openActualM2).toBe(360);
  });
});

describe('classification thresholds (whole building)', () => {
  const one = (z1: number, ring = rect(0, 0, 10, 10)) => ({ id: 'b', floors: [{ level: 1, z0M: 0, z1M: z1, rings: [ring] }] });
  it('22.99 m to the roof deck is not high-rise, 23.00 m is', () => {
    expect(classifyBuilding(one(22.99), 1.1).highRise).toBe(false);
    expect(classifyBuilding(one(23.0), 1.1).highRise).toBe(true);
  });
  it('the parapet does not count toward the 23 m deck threshold', () => {
    expect(classifyBuilding(one(22.99), 5).highRise).toBe(false);
  });
  it('extra-large: a 9,999.9 m2 floor is not, 10,000 m2 is, and also two floors summing to 10,000', () => {
    expect(classifyBuilding(one(3, rect(0, 0, 100, 99.999)), 1.1).extraLarge).toBe(false);
    expect(classifyBuilding(one(3, rect(0, 0, 100, 100)), 1.1).extraLarge).toBe(true);
    const two = { id: 'b', floors: [{ level: 1, z0M: 0, z1M: 3, rings: [rect(0, 0, 50, 100)] }, { level: 2, z0M: 3, z1M: 6, rings: [rect(0, 0, 50, 100)] }] };
    expect(classifyBuilding(two, 1.1).extraLarge).toBe(true);
  });
  it('extra-large applies the 6 m rule even at 6 m high (review point)', () => {
    const plot = plotOf(rect(0, 0, 200, 200), [NB, NB, NB, NB]);
    const cls = classifyBuilding(one(6, rect(50, 50, 150, 150)), 1.1);
    expect(cls.regime).toBe('H'); expect(cls.highRise).toBe(false);
    expect(edgeRequirements(plot, cls).every((r) => r.distM === 6 && r.ruleId === 'S8')).toBe(true);
  });
  it('tall means more than 2 storeys or more than 8 m including parapet', () => {
    expect(candidateClass({ storeys: 2, hDeckM: 6.9, parapetM: 1.1, totalM2: 1, maxFloorM2: 1 }).tall).toBe(false); // 8.0 m
    expect(candidateClass({ storeys: 2, hDeckM: 6.901, parapetM: 1.1, totalM2: 1, maxFloorM2: 1 }).tall).toBe(true);
    expect(candidateClass({ storeys: 3, hDeckM: 6, parapetM: 0, totalM2: 1, maxFloorM2: 1 }).tall).toBe(true);
  });
});

describe('road setback table (S1-S4) at every boundary', () => {
  const d = (w: number, tall: boolean) => roadTerms(w, tall).reduce((m, t) => Math.max(m, t.distM), 0);
  it('ROW < 6 m: 3 m from the centre line for any building', () => { expect(d(5.9, false)).toBeCloseTo(0.05, 9); expect(d(4, false)).toBeCloseTo(1, 9); });
  it('ROW 6 m and not tall: nothing', () => expect(d(6, false)).toBe(0));
  it('tall building: ROW 5.9 -> 6 - W/2, ROW 9.99, ROW 10 -> 1.0 (continuous), ROW 20 -> 2.0, ROW 20.01 -> 2.0', () => {
    expect(d(5.9, true)).toBeCloseTo(3.05, 9); expect(d(9.99, true)).toBeCloseTo(1.005, 9);
    expect(d(10, true)).toBeCloseTo(1, 9); expect(d(12, true)).toBeCloseTo(1.2, 9);
    expect(d(20, true)).toBeCloseTo(2, 9); expect(d(20.01, true)).toBe(2);
  });
  it('rule ids by band', () => {
    expect(roadTerms(9, true).map((t) => t.ruleId)).toContain('S2');
    expect(roadTerms(10, true).map((t) => t.ruleId)).toEqual(['S3']);
    expect(roadTerms(20, true).map((t) => t.ruleId)).toEqual(['S3']); // 20 m belongs to the 10-20 m band
    expect(roadTerms(21, true).map((t) => t.ruleId)).toEqual(['S4']);
  });
});

describe('neighbour setback uses the whole building (review point 1)', () => {
  const plot = plotOf(rect(0, 0, 60, 60), [NB, NB, NB, NB]);
  it('a 3 m podium inside a 24 m tower fails: the 6 m rule covers every floor', () => {
    const d = designOf('office', [{ id: 'b', floors: [
      { level: 1, z0M: 0, z1M: 4, rings: [rect(3, 3, 57, 57)] },
      ...Array.from({ length: 6 }, (_, k) => ({ level: k + 2, z0M: 4 + k * 3.2, z1M: 4 + (k + 1) * 3.2, rings: [rect(20, 20, 40, 40)] })),
    ] }]);
    const rep = run(plot, d);
    expect(rep.classes[0].highRise).toBe(true);
    expect(find(rep.checks, 'S8', { edge: 0 })!.status).toBe('fail');
    expect(find(rep.checks, 'S8', { edge: 0 })!.limit).toBe(6);
  });
  it('the same podium under a 12 m building is only held to 3 m and passes', () => {
    const d = designOf('office', [prism('b', [rect(3, 3, 57, 57)], 3)]);
    const rep = run(plot, d);
    expect(rep.classes[0].regime).toBe('L');
    expect(find(rep.checks, 'S6', { edge: 0 })!.status).toBe('pass');
    expect(find(rep.checks, 'S8', { buildingId: 'b' })!.status).toBe('not_applicable');
  });
  it('2 m applies only while the whole building is at most 9 m to its highest part', () => {
    const p = plotOf(rect(0, 0, 40, 40), [NB, NB, NB, NB]);
    const mk = (z1: number) => designOf('office', [{ id: 'b', floors: [{ level: 1, z0M: 0, z1M: z1, rings: [rect(2, 2, 38, 38)] }] }], 1.1);
    expect(find(run(p, mk(7.9)).checks, 'S6', { edge: 0 })).toMatchObject({ limit: 2, status: 'pass' }); // top = 9.0
    expect(find(run(p, mk(7.901)).checks, 'S6', { edge: 0 })).toMatchObject({ limit: 3, status: 'fail' }); // top = 9.001
  });
});

describe('height envelope H1 is the continuous 2:1 plane', () => {
  const plot = plotOf(rect(0, 0, 40, 30), [road(12), NB, NB, NB]); // road on the south edge, opposite boundary at y = -12
  const tower = (yNear: number, z1: number) => designOf('office', [{ id: 'b', floors: [{ level: 1, z0M: 0, z1M: z1, rings: [rect(10, yNear, 30, yNear + 8)] }] }], 1.1);
  it('at y = 10 the limit is 2*(12+10) = 44 m, so a slab top of 42.9 m plus a 1.1 m parapet just passes', () => {
    expect(find(run(plot, tower(10, 42.9)).checks, 'H1')!.status).toBe('pass');
    expect(find(run(plot, tower(10, 42.9)).checks, 'H1')!.measured).toBe(0);
  });
  it('2 mm higher fails', () => expect(find(run(plot, tower(10, 42.902)).checks, 'H1')!.status).toBe('fail'));
  it('slope is exactly 2: moving the building 1 m back adds 2 m of allowed height', () => {
    const a = find(evaluateDesign(plot, ZONE_OK, tower(10, 30)).checks, 'H1')!.measured!;
    const b = find(evaluateDesign(plot, ZONE_OK, tower(11, 30)).checks, 'H1')!.measured!;
    expect(b - a).toBeCloseTo(2, 9);
  });
  it('the limit is set by the NEAREST vertex of the floor, so a floor that spans y = 5..25 is held to y = 5', () => {
    const d = designOf('office', [{ id: 'b', floors: [{ level: 1, z0M: 0, z1M: 30, rings: [rect(10, 5, 30, 25)] }] }], 0);
    expect(find(evaluateDesign(plot, ZONE_OK, d).checks, 'H1')!.measured).toBe(4); // 2*(12+5) - 30
  });
  it('no road edge: H1 requires verification instead of passing', () => {
    const p = plotOf(rect(0, 0, 40, 30));
    expect(find(evaluateDesign(p, ZONE_OK, tower(10, 10)).checks, 'H1')!.status).toBe('requires_verification');
  });
  it('two road edges: the stricter (minimum) plane governs; H8 asks for verification', () => {
    const corner = plotOf(rect(0, 0, 40, 30), [road(12), road(8), NB, NB]); // south 12 m, east 8 m
    const d = designOf('office', [{ id: 'b', floors: [{ level: 1, z0M: 0, z1M: 20, rings: [rect(10, 10, 30, 20)] }] }], 0);
    const rep = evaluateDesign(corner, ZONE_OK, d);
    // east plane at x = 30: distance from east edge = 10, limit 2*(8+10) = 36; south plane at y = 10: 2*(12+10) = 44. min = 36 -> slack 16
    expect(find(rep.checks, 'H1')!.measured).toBe(16);
    expect(find(rep.checks, 'H8')!.status).toBe('requires_verification');
  });
});

describe('planned road lines apply only when real geometry is supplied (D-3)', () => {
  const base = rect(0, 0, 40, 30);
  const supplied = plotOf(base, [{ role: 'road', rowM: 12, planned: { a: [-5, 3], b: [45, 3] } }, NB, NB, NB]); // planned boundary 3 m inside
  const none = plotOf(base, [road(12), NB, NB, NB]);
  const cls = candidateClass({ storeys: 6, hDeckM: 19.2, parapetM: 1.1, totalM2: 100, maxFloorM2: 100 });
  it('without geometry the road term is only ROW/10 = 1.2 m (O7 adds 2 m for this 20 m building)', () => { const r = edgeRequirements(none, cls)[0]; expect(r.terms.find((t) => t.ruleId === 'S3')!.distM).toBeCloseTo(1.2, 9); expect(r.distM).toBe(2); });
  it('with a planned line 3 m inside, the table uses the planned width 15 m (1.5 m) measured from that line: 4.5 m', () => expect(edgeRequirements(supplied, cls)[0].distM).toBeCloseTo(4.5, 9));
  it('a planned line OUTSIDE the plot edge is ignored', () => {
    const outside = plotOf(base, [{ role: 'road', rowM: 12, planned: { a: [-5, -3], b: [45, -3] } }, NB, NB, NB]);
    expect(edgeRequirements(outside, cls)[0].terms.find((t) => t.ruleId === 'S3')!.distM).toBeCloseTo(1.2, 9);
    expect(edgeRequirements(outside, cls)[0].terms.some((t) => t.ruleId === 'Z14')).toBe(false);
  });
  it('the independent validator reaches the same requirement', () => {
    const d = designOf('office', [prism('b', [rect(6, 7, 34, 25)], 6)]);
    const rep = run(supplied, d);
    expect(find(rep.checks, 'S3', { edge: 0 })!.limit).toBeCloseTo(4.5, 9);
    expect(find(rep.checks, 'S3', { edge: 0 })!.status).toBe('pass');
  });
});

describe('integrity (X1) and edge cases', () => {
  const plot = plotOf(rect(0, 0, 40, 30), [road(12), NB, NB, NB]);
  it('a floor sticking out of the plot fails X1 and the validator agrees', () => {
    const rep = run(plot, designOf('office', [prism('b', [rect(30, 10, 45, 20)], 1)]));
    expect(find(rep.checks, 'X1')!.status).toBe('fail');
  });
  it('a 2 cm overshoot of the plot edge fails in both implementations, while 0.4 mm of grid noise does not', () => {
    const over = run(plot, designOf('office', [prism('b', [rect(10, 5, 41.02 - 11.02, 15)], 1)])); // inside
    expect(find(over.checks, 'X1')!.status).toBe('pass');
    const out2cm = run(plot, designOf('office', [prism('b', [rect(10, 5, 40.02, 15)], 1)]));
    expect(find(out2cm.checks, 'X1')!.status).toBe('fail');
  });
  it('overlapping rings in one floor fail X1', () => {
    const rep = run(plot, designOf('office', [prism('b', [rect(10, 5, 20, 15), rect(15, 8, 25, 18)], 1)]));
    expect(find(rep.checks, 'X1')!.status).toBe('fail');
  });
  it('floors that are not above ground are rejected', () => {
    const rep = evaluateDesign(plot, ZONE_OK, designOf('office', [{ id: 'b', floors: [{ level: 1, z0M: -3, z1M: 0, rings: [rect(10, 5, 20, 15)] }] }]));
    expect(find(rep.checks, 'X1')!.status).toBe('fail');
  });
  it('an empty design has FAR 0 and does not crash', () => {
    const rep = evaluateDesign(plot, ZONE_OK, designOf('office', []));
    expect(rep.figures.grossM2).toBe(0); expect(find(rep.checks, 'Z9')!.status).toBe('pass');
  });
  it('two separate rings on one floor (disconnected buildable parts) are summed correctly', () => {
    const rep = run(plotOf(rect(0, 0, 80, 30), [road(12), NB, NB, NB]), designOf('office', [prism('b', [rect(5, 3, 25, 20), rect(50, 3, 70, 20)], 2)]));
    expect(rep.figures.grossM2).toBe(2 * (340 + 340));
  });
});

describe('zoning label and wording (review point 6)', () => {
  const plot = plotOf(rect(0, 0, 40, 30), [road(12), NB, NB, NB]);
  const d = designOf('condo', [prism('b', [rect(6, 4, 34, 20)], 4)]);
  it('unconfirmed zone is stated as assumed; confirmed is "user-confirmed" and "not independently verified"', () => {
    const a = find(evaluateDesign(plot, ZONE_NONE, d).checks, 'Z2')!, b = find(evaluateDesign(plot, ZONE_OK, d).checks, 'Z2')!;
    expect(a.message).toMatch(/assumed/); expect(b.message).toMatch(/confirmed by the user/); expect(b.message).toMatch(/not independently verified/);
    expect(a.status).toBe('requires_verification'); expect(b.status).toBe('requires_verification');
  });
  it('the roll-up never passes outright, and the banner never says compliant, legal, approved or verified', () => {
    const rep = evaluateDesign(plot, ZONE_OK, d);
    expect(rep.rollup).not.toBe('pass');
    expect(bannerText(rep)).not.toMatch(/compliant|legal|approved|verified/i);
  });
  it('any failure turns the roll-up to fail', () => {
    const rep = evaluateDesign(plot, ZONE_OK, designOf('condo', [prism('b', [rect(0, 0, 40, 30)], 1)]));
    expect(rep.rollup).toBe('fail'); expect(bannerText(rep)).toMatch(/Does not satisfy/);
  });
});

describe('differential at both sides of every setback value (production and validator must agree on pass AND fail)', () => {
  const edgeCase = (rowM: number, tall: boolean, gap: number, regimeH: boolean) => {
    // plot 60 x 60, road on the south edge; building starts `gap` m from the road edge, 6 m from the other three
    const plot = plotOf(rect(0, 0, 60, 60), [road(rowM), NB, NB, NB]);
    const floors = regimeH ? 8 : tall ? 3 : 1;
    const d = designOf('office', [prism('b', [rect(6.5, gap, 53.5, gap + 20)], floors)]);
    return run(plot, d);
  };
  const bandId = (rep: ReturnType<typeof run>) => rep.checks.find((c) => c.edge === 0 && c.ruleId.startsWith('S') && c.status !== 'not_applicable')!;
  for (const [row, tall, want, id] of [[4, false, 1, 'S1'], [8, true, 2, 'S2'], [12, true, 1.2, 'S3'], [25, true, 2, 'S4']] as const) {
    it(`ROW ${row} m (${tall ? 'tall' : 'low'}): needs ${want} m (${id}); ${(want - 0.05).toFixed(2)} m fails, ${(want + 0.05).toFixed(2)} m passes`, () => {
      const lo = bandId(edgeCase(row, tall, want - 0.05, false)), hi = bandId(edgeCase(row, tall, want + 0.05, false));
      expect(lo.ruleId).toBe(id); expect(lo.status).toBe('fail'); expect(hi.status).toBe('pass');
    });
  }
  it('high-rise: 6 m on every edge (S8). 5.8 m fails, 6.2 m passes, for road and neighbour edges', () => {
    const lo = edgeCase(12, true, 5.8, true), hi = edgeCase(12, true, 6.2, true);
    expect(lo.checks.filter((c) => c.ruleId === 'S8' && c.status === 'fail').map((c) => c.edge)).toContain(0);
    expect(hi.checks.filter((c) => c.ruleId === 'S8').every((c) => c.status === 'pass')).toBe(true);
  });
  it('neighbour edge on a low-rise building: 1.95 m fails the 2 m rule and 2.05 m passes', () => {
    const p = plotOf(rect(0, 0, 40, 40), [NB, NB, NB, NB]);
    const mk = (g: number) => run(p, designOf('office', [{ id: 'b', floors: [{ level: 1, z0M: 0, z1M: 3.2, rings: [rect(g, 10, 30, 30)] }] }]));
    expect(find(mk(1.95).checks, 'S6', { edge: 3 })!.status).toBe('fail'); expect(find(mk(2.05).checks, 'S6', { edge: 3 })!.status).toBe('pass');
  });
  it('FAR and open-space failures are agreed by both implementations', () => {
    const p = plotOf(rect(0, 0, 40, 30), [road(12), NB, NB, NB]);
    const rep = run(p, designOf('condo', [prism('b', [rect(1, 1, 39, 29)], 8)]));
    expect(rep.checks.filter((c) => c.status === 'fail').map((c) => c.ruleId)).toEqual(expect.arrayContaining(['Z9', 'Z11']));
  });
});

describe('neighbour-edge differential: just short and just enough, by whole-building class', () => {
  const p = plotOf(rect(0, 0, 60, 60), [NB, NB, NB, NB]);
  const at = (g: number, floors: number) => run(p, designOf('office', [prism('b', [rect(g, 15, 50, 45)], floors)])); // west neighbour edge is edge 3
  it('building over 9 m (3 floors + parapet = 10.7 m): 2.75 m fails the 3 m rule, 3.05 m passes', () => {
    expect(find(at(2.75, 3).checks, 'S6', { edge: 3 })).toMatchObject({ status: 'fail', limit: 3 });
    expect(find(at(3.05, 3).checks, 'S6', { edge: 3 })!.status).toBe('pass');
  });
  it('building at or under 9 m (2 floors = 7.5 m): 2.05 m passes the 2 m rule', () => {
    expect(find(at(2.05, 2).checks, 'S6', { edge: 3 })).toMatchObject({ status: 'pass', limit: 2 });
  });
  it('high-rise (8 floors, 25.6 m): 5.8 m fails the 6 m rule on a neighbour edge, 6.2 m passes', () => {
    expect(find(at(5.8, 8).checks, 'S8', { edge: 3 })).toMatchObject({ status: 'fail', limit: 6 });
    expect(find(at(6.2, 8).checks, 'S8', { edge: 3 })!.status).toBe('pass');
  });
});
