import { useCallback, useEffect, useRef, useState } from 'react';
import { LatestOnly, type PlanRequest, type PlanResponse } from '../worker/protocol';

export interface EngineState { pending: boolean; result: PlanResponse | null; error: string | null; ms: number | null }
export interface EngineStats { sent: number; applied: number; discarded: number }
const DEBOUNCE_MS = 90;

/** Runs the engine in a Web Worker. Only the newest request's answer is ever applied (stale-result protection, D-27). */
export function useEngine() {
  const [state, setState] = useState<EngineState>({ pending: false, result: null, error: null, ms: null });
  const worker = useRef<Worker | null>(null);
  const tracker = useRef(new LatestOnly());
  const timer = useRef<number | undefined>(undefined);
  const stats = useRef<EngineStats>({ sent: 0, applied: 0, discarded: 0 });
  const last = useRef<Omit<PlanRequest, 'id'> | null>(null);

  useEffect(() => {
    const w = new Worker(new URL('../worker/engine.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    (window as unknown as { __engine: unknown }).__engine = stats.current;
    w.onmessage = (ev: MessageEvent<PlanResponse>) => {
      const res = tracker.current.accept(ev.data);
      if (!res) { stats.current.discarded++; return; }
      stats.current.applied++;
      setState({ pending: false, result: res, error: res.ok === false && res.error ? res.error : null, ms: res.ms });
    };
    w.onerror = (e) => setState((s) => ({ ...s, pending: false, error: e.message || 'The calculation worker failed.' }));
    return () => { w.terminate(); window.clearTimeout(timer.current); };
  }, []);

  const run = useCallback((req: Omit<PlanRequest, 'id'> | null) => {
    window.clearTimeout(timer.current);
    last.current = req;
    if (!req) { tracker.current.next(); setState({ pending: false, result: null, error: null, ms: null }); return; }
    setState((s) => ({ ...s, pending: true }));
    timer.current = window.setTimeout(() => {
      const id = tracker.current.next();
      stats.current.sent++;
      worker.current?.postMessage({ ...req, id });
    }, DEBOUNCE_MS);
  }, []);

  /** Start a fresh worker (after a crash) and repeat the last request. */
  const retry = useCallback(() => {
    worker.current?.terminate();
    const w = new Worker(new URL('../worker/engine.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    w.onmessage = (ev: MessageEvent<PlanResponse>) => { const res = tracker.current.accept(ev.data); if (res) { stats.current.applied++; setState({ pending: false, result: res, error: res.ok === false && res.error ? res.error : null, ms: res.ms }); } else stats.current.discarded++; };
    w.onerror = (e) => setState((s) => ({ ...s, pending: false, error: e.message || 'The calculation worker failed.' }));
    if (last.current) { setState((s) => ({ ...s, pending: true, error: null })); const id = tracker.current.next(); stats.current.sent++; w.postMessage({ ...last.current, id }); }
  }, []);

  return { ...state, run, retry };
}
