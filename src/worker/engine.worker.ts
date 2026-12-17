import { computePlan, type PlanRequest } from '../engine/plan';

self.onmessage = (ev: MessageEvent<PlanRequest>) => {
  try { (self as unknown as Worker).postMessage(computePlan(ev.data)); }
  catch (e) { (self as unknown as Worker).postMessage({ id: ev.data.id, ok: false, issues: [], error: String(e), ms: 0 }); }
};
