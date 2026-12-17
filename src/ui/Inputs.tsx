import type { Pt } from '../engine/geo/crs';
import type { BuildingType, EdgeSpec, Facts, ZoneState } from '../engine/model/types';
import { fmt1, m2 } from './format';

export interface PlotInput { ring: Pt[]; edges: EdgeSpec[] }
export const TYPES: { id: BuildingType; label: string }[] = [{ id: 'condo', label: 'Condominium' }, { id: 'hotel', label: 'Hotel' }, { id: 'office', label: 'Office' }];

const edgeLen = (r: Pt[], i: number) => Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]);

export function ZoneBox({ zone, onChange, resetNote, canConfirm }: { zone: ZoneState; onChange(z: ZoneState): void; resetNote: boolean; canConfirm: boolean }) {
  const ok = zone.confirmation === 'user-confirmed';
  return (
    <section className={`zone ${ok ? 'confirmed' : ''}`} data-testid="zone-box" aria-label="Zoning confirmation">
      <div className="zone-head"><b>Zone ย.9</b><span className="chip">{ok ? 'Confirmed by you · not verified' : 'Not confirmed'}</span></div>
      <p>{ok ? 'You say this plot is in zone ย.9. PlotIQ has no zoning layer and cannot check it.' : 'PlotIQ applies the rules of zone ย.9 only. Check the BMA zoning map or a land-use certificate, then confirm.'}</p>
      {resetNote && !ok && <p className="warn-text" role="status">The plot moved to a new location, so your confirmation was cleared. Confirm the zone again.</p>}
      <label className="check"><input type="checkbox" data-testid="zone-confirm" disabled={!canConfirm} checked={ok} onChange={(e) => onChange({ ...zone, confirmation: e.target.checked ? 'user-confirmed' : 'unconfirmed' })} /> This plot is in zone ย.9{!canConfirm && <span className="muted small"> (choose a plot first)</span>}</label>
    </section>
  );
}

export function Seg<T extends string>({ value, options, onChange, testid }: { value: T; options: { id: T; label: string }[]; onChange(v: T): void; testid?: string }) {
  return <div className="seg" role="group" data-testid={testid}>{options.map((o) => <button key={o.id} type="button" className={o.id === value ? 'on' : ''} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>;
}

export const ROW_MIN = 1, ROW_MAX = 100;
const PRESETS = [6, 8, 12, 16, 20, 30];
export const rowError = (e: EdgeSpec): string | null => (e.role !== 'road' ? null : e.rowM === undefined || Number.isNaN(e.rowM) ? 'Enter the road width.' : e.rowM < ROW_MIN || e.rowM > ROW_MAX ? `Between ${ROW_MIN} and ${ROW_MAX} m.` : null);

export function EdgeTable({ plot, onChange, assumed }: { plot: PlotInput; onChange(edges: EdgeSpec[]): void; assumed: boolean }) {
  const set = (i: number, e: EdgeSpec) => onChange(plot.edges.map((x, k) => (k === i ? e : x)));
  const road = plot.edges.findIndex((e) => e.role === 'road');
  return (
    <div className="edges" data-testid="edge-table">
      {assumed && (
        <div className="assumed" data-testid="assumed-road" role="note">
          <b>Starting assumption</b>
          <span>{road >= 0 ? `Side ${road + 1} (the longest) is a public road, ROW ${plot.edges[road].rowM} m.` : 'No road side set.'} Change it below to match your plot.</span>
        </div>
      )}
      {plot.ring.map((_, i) => {
        const e = plot.edges[i] ?? { role: 'neighbour' as const };
        const err = rowError(e);
        return (
          <div className={`edge-row ${e.role}`} key={i}>
            <span className="edge-n" aria-hidden="true">{i + 1}</span>
            <span className="edge-len"><span className="sr">Side {i + 1}, </span>{fmt1(edgeLen(plot.ring, i))} m</span>
            <div className="edge-ctl">
              <Seg value={e.role} options={[{ id: 'road', label: 'Road' }, { id: 'neighbour', label: 'Neighbour' }]} onChange={(role) => set(i, role === 'road' ? { role, rowM: e.rowM ?? 12 } : { role })} />
              {e.role === 'road' && <>
                <label className={`row-in ${err ? 'bad' : ''}`}>Road width (ROW) <input type="number" inputMode="decimal" min={ROW_MIN} max={ROW_MAX} step={0.5} data-testid={`row-${i}`} aria-invalid={!!err} aria-describedby={err ? `rowerr-${i}` : undefined}
                  value={e.rowM ?? ''} onChange={(ev) => set(i, { role: 'road', rowM: ev.target.value === '' ? undefined : Number(ev.target.value) })} /> m</label>
                <span className="presets" role="group" aria-label={`Common road widths for side ${i + 1}`}>{PRESETS.map((v) => <button key={v} type="button" className={e.rowM === v ? 'on' : ''} onClick={() => set(i, { role: 'road', rowM: v })}>{v}</button>)}</span>
                {err && <span className="warn-text" id={`rowerr-${i}`} role="alert">{err}</span>}
              </>}
            </div>
          </div>
        );
      })}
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

export function PlotStats({ areaM2, perimM, corners, validity, replaced, kind, coverage }: { areaM2: number | null; perimM: number | null; corners: number; validity: string | null; replaced: number; kind: 'demo' | 'stress' | 'drawn'; coverage: 'none' | 'inside' | 'partial' | 'outside' }) {
  return (
    <div className="kv" data-testid="stats">
      {kind !== 'drawn' && <div className={`kind ${kind}`} data-testid="plot-kind">{kind === 'stress' ? 'Synthetic stress-test plot at Asoke. Not a real parcel, and the annex map shows Asoke as commercial (พ) or ย.10, not ย.9.' : 'Demo plot: a made-up shape on open ground in Thonglor. Annex-map reading puts this block in ย.9 (about 250 m accuracy, not verified). Not a real parcel.'}</div>}
      <div><span>Area</span><b data-testid="area">{areaM2 === null ? '–' : m2(areaM2)}</b></div>
      <div><span>Perimeter</span><b>{perimM === null ? '–' : `${fmt1(perimM)} m`}</b></div>
      <div><span>Corners</span><b>{corners}</b></div>
      {validity && <div className="bad-line" data-testid="validity" role="alert">{validity}</div>}
      {(coverage === 'outside' || coverage === 'partial') && <div className="note" data-testid="coverage-left">{coverage === 'outside' ? 'This plot is outside the detailed surroundings area.' : 'This plot reaches past the detailed surroundings area.'} Neighbouring buildings come from the basemap with unknown heights, so existing buildings under the plot are not listed or removed individually.</div>}
      {replaced > 0 && <div className="note" data-testid="overlap">{replaced} existing OSM building{replaced > 1 ? 's' : ''} stand on this plot and are treated as demolished. Use the Layers panel to see them.</div>}
    </div>
  );
}
