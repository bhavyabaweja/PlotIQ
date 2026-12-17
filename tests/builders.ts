import type { Pt } from '../src/engine/geo/crs';
import type { Building, BuildingType, Design, EdgeSpec, Plot, ZoneState } from '../src/engine/model/types';
import { makePlot } from '../src/engine/plot';

export const ZONE_OK: ZoneState = { id: 'ya9', confirmation: 'user-confirmed', subArea: 'test' };
export const ZONE_NONE: ZoneState = { id: 'ya9', confirmation: 'unconfirmed' };

export function plotOf(ring: Pt[], edges?: EdgeSpec[]): Plot {
  const r = makePlot(ring, edges, { minAreaM2: 1, maxAreaM2: 1e7 });
  if (!r.ok) throw new Error('test plot invalid: ' + r.issues.join(','));
  return r.plot;
}
export const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const NB: EdgeSpec = { role: 'neighbour' };
export const road = (rowM: number): EdgeSpec => ({ role: 'road', rowM });

/** Same rings on every floor, `n` floors of height `h`. */
export function prism(id: string, rings: Pt[][], n: number, h = 3.2): Building {
  return { id, floors: Array.from({ length: n }, (_, k) => ({ level: k + 1, z0M: Math.round(k * h * 1000) / 1000, z1M: Math.round((k + 1) * h * 1000) / 1000, rings })) };
}
export function designOf(type: BuildingType, buildings: Building[], parapetM = 1.1, id = 'd'): Design {
  return { id, name: id, type, buildings, parapetM };
}

import { expect } from 'vitest';
import { evaluateDesign } from '../src/engine/evaluate';
import { disagreements, validateIndependently } from '../src/engine/validate/independent';
import type { CheckResult, Facts } from '../src/engine/model/types';

/** Evaluate with production and with the independent validator, and require that they agree on every check the validator makes. */
export function runBoth(plot: Plot, d: Design, facts: Facts = {}, zone: ZoneState = ZONE_OK) {
  const rep = evaluateDesign(plot, zone, d, facts);
  expect(disagreements(rep, validateIndependently(plot, d, undefined, facts)), 'production and independent validator disagree').toEqual([]);
  return rep;
}
export const pick = (checks: CheckResult[], id: string, extra: Partial<CheckResult> = {}) =>
  checks.find((c) => c.ruleId === id && Object.entries(extra).every(([k, v]) => (c as unknown as Record<string, unknown>)[k] === v));
