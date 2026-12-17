import type { Pt } from '../engine/geo/crs';
import type { BuildingType, EdgeSpec, Facts, ZoneState } from '../engine/model/types';
import { fmt1, m2 } from './format';

export interface PlotInput { ring: Pt[]; edges: EdgeSpec[] }
export const TYPES: { id: BuildingType; label: string }[] = [{ id: 'condo', label: 'Condominium' }, { id: 'hotel', label: 'Hotel' }, { id: 'office', label: 'Office' }];

const edgeLen = (r: Pt[], i: number) => Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]);

export function ZoneBox({ zone, onChange }: { zone: ZoneState; onChange(z: ZoneState): void }) {
  const ok = zone.confirmation === 'user-confirmed';
  return (
    <section className={`zone ${ok ? 'confirmed' : ''}`} data-testid="zone-box">
      <div className="zone-head"><b>Zone ย.9</b><span className="chip">{ok ? 'Confirmed by you · not verified' : 'Not confirmed'}</span></div>
      <p>{ok ? 'You say this plot lies in zone ย.9. The tool has no zoning layer and cannot check it.' : 'This tool applies the rules of zone ย.9 only. Confirm the plot is in that zone, from the BMA zoning map or a land-use certificate.'}</p>
      <label className="check"><input type="checkbox" data-testid="zone-confirm" checked={ok} onChange={(e) => onChange({ ...zone, confirmation: e.target.checked ? 'user-confirmed' : 'unconfirmed' })} /> I confirm this plot is in zone ย.9</label>
    </section>
  );
}

export function Seg<T extends string>({ value, options, onChange, testid }: { value: T; options: { id: T; label: string }[]; onChange(v: T): void; testid?: string }) {
  return <div className="seg" role="group" data-testid={testid}>{options.map((o) => <button key={o.id} type="button" className={o.id === value ? 'on' : ''} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>;
}

export function EdgeTable({ plot, onChange, issues }: { plot: PlotInput; onChange(edges: EdgeSpec[]): void; issues: string[] }) {
  const set = (i: number, e: EdgeSpec) => onChange(plot.edges.map((x, k) => (k === i ? e : x)));
  return (
    <div className="edges" data-testid="edge-table">
      {plot.ring.map((_, i) => {
        const e = plot.edges[i] ?? { role: 'neighbour' as const };
        const bad = e.role === 'road' && !(e.rowM && e.rowM > 0);
        return (
          <div className="edge-row" key={i}>
            <span className="edge-n">{i + 1}</span>
            <span className="edge-len">{fmt1(edgeLen(plot.ring, i))} m</span>
            <div className="edge-ctl"><Seg value={e.role} options={[{ id: 'road', label: 'Road' }, { id: 'neighbour', label: 'Neighbour' }]}
              onChange={(role) => set(i, role === 'road' ? { role, rowM: e.rowM ?? 12 } : { role })} />
            {e.role === 'road' && <label className={`row-in ${bad ? 'bad' : ''}`}>ROW <input type="number" min={1} max={100} step={0.5} data-testid={`row-${i}`} value={e.rowM ?? ''} onChange={(ev) => set(i, { role: 'road', rowM: ev.target.value === '' ? undefined : Number(ev.target.value) })} /> m</label>}</div>
          </div>
        );
      })}
      {issues.length > 0 && <p className="warn-text">{issues.join(' ')}</p>}
    </div>
  );
}

const TRI: { id: 'unknown' | 'yes' | 'no'; label: string }[] = [{ id: 'unknown', label: "Don't know" }, { id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }];
const toTri = (v?: boolean) => (v === undefined ? 'unknown' : v ? 'yes' : 'no');
const fromTri = (v: string) => (v === 'unknown' ? undefined : v === 'yes');

export function FactsBox({ facts, type, onChange }: { facts: Facts; type: BuildingType; onChange(f: Facts): void }) {
  return (
    <details className="facts">
      <summary>Site facts only you know <span className="muted small">(optional)</span></summary>
      <p className="muted small">Each answer you give is shown as your statement. None is verified, and "yes" never turns a check into a pass.</p>
      <div className="fact"><span>Road frontage continues to a second public road</span><Seg value={toTri(facts.continuousToSecondRoad)} options={TRI} onChange={(v) => onChange({ ...facts, continuousToSecondRoad: fromTri(v) })} /></div>
      {facts.continuousToSecondRoad && <label className="row-in">Second road ROW <input type="number" min={1} step={0.5} value={facts.secondRoadRowM ?? ''} onChange={(e) => onChange({ ...facts, secondRoadRowM: e.target.value === '' ? undefined : Number(e.target.value) })} /> m</label>}
      {type === 'hotel' && <>
        <div className="fact"><span>Plot within 500 m of a mass-transit station</span><Seg value={toTri(facts.stationWithin500m)} options={TRI} onChange={(v) => onChange({ ...facts, stationWithin500m: fromTri(v) })} /></div>
        <div className="fact"><span>Plot meets the road-network test for larger hotels</span><Seg value={toTri(facts.roadNetworkQualifies)} options={TRI} onChange={(v) => onChange({ ...facts, roadNetworkQualifies: fromTri(v) })} /></div>
      </>}
      {type === 'office' && <div className="fact"><span>Near a river, the sea, or a national or historical park</span><Seg value={toTri(facts.nearRiverOrPark)} options={TRI} onChange={(v) => onChange({ ...facts, nearRiverOrPark: fromTri(v) })} /></div>}
    </details>
  );
}

export function PlotStats({ areaM2, perimM, corners, validity, overlaps }: { areaM2: number | null; perimM: number | null; corners: number; validity: string | null; overlaps: number }) {
  return (
    <div className="kv" data-testid="stats">
      <div><span>Area</span><b data-testid="area">{areaM2 === null ? '–' : m2(areaM2)}</b></div>
      <div><span>Perimeter</span><b>{perimM === null ? '–' : `${fmt1(perimM)} m`}</b></div>
      <div><span>Corners</span><b>{corners}</b></div>
      {validity && <div className="bad-line" data-testid="validity">{validity}</div>}
      {overlaps > 0 && <div className="note" data-testid="overlap">{overlaps} existing building{overlaps > 1 ? 's' : ''} on the plot are hidden on the map, as if cleared.</div>}
    </div>
  );
}
