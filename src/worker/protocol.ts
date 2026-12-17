// Request/response protocol for running the engine in a Web Worker (integrated in M6).
// Every request carries an id; a response is applied only if its id is still the latest (stale-result protection, D-27).
import type { EdgeSpec, ZoneState, Design } from '../engine/model/types';
import type { Pt } from '../engine/geo/crs';
import type { Report } from '../engine/evaluate';
import type { PlanRequest, PlanResponse } from '../engine/plan';
export type { PlanRequest, PlanResponse };

export interface EvalRequest { id: number; ring: Pt[]; edges: EdgeSpec[]; zone: ZoneState; design: Design }
export type EvalResponse = { id: number; ok: true; report: Report } | { id: number; ok: false; error: string };

export class LatestOnly {
  private latest = 0;
  /** Issue the id for a new request; any earlier id becomes stale. */
  next(): number { return ++this.latest; }
  isCurrent(id: number): boolean { return id === this.latest; }
  /** Pass a response through only if it answers the newest request. */
  accept<T extends { id: number }>(res: T): T | null { return this.isCurrent(res.id) ? res : null; }
}
