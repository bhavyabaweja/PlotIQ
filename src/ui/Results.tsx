import { useState } from 'react';
import { bannerText } from '../engine/evaluate';
import type { GeneratedDesign, PlanOutcome } from '../engine/generate/generate';
import type { BuildingType, CheckResult, Floor } from '../engine/model/types';
import { unitsEstimate } from '../engine/rules/programme';
import { ASSUMPTIONS } from './assumptions';
import { Checklist, StatusChip, checkKey } from './Checklist';
import { fmt1, m, m2, pct } from './format';
import { IconWarn, Silhouette } from './icons';
import { NOT_ASSESSED } from './notAssessed';

const ringArea = (r: [number, number][]) => Math.abs(r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) / 2;
export const floorArea = (f: Floor) => f.rings.reduce((s, r) => s + ringArea(r), 0);
const r1 = (v: number) => Math.round(v * 10) / 10;
/** Area of one floor as displayed (0.1 m²). Every total on screen is the sum of these, so the numbers reconcile exactly. */
export const floorShown = (f: Floor) => r1(floorArea(f));
export const gfaShown = (g: GeneratedDesign) => r1(g.design.buildings.flatMap((b) => b.floors).reduce((s, f) => s + floorShown(f), 0));
const LETTER = ['A', 'B'];
const DESCRIPTOR: Record<string, string> = { tower: 'Tall and compact, more open ground', garden: 'Mid-rise just under 23 m, generous open space', wide: 'Low and wide, maximum footprint' };

function Funnel({ siteM2, outcome, buildableM2, maxFloors, best, nSides }: { siteM2: number; outcome: PlanOutcome; buildableM2: number | null; maxFloors: number | null; best: number; nSides: number }) {
  const th = outcome.theoretical.gfaM2;
  return (
    <section aria-label="From plot to design" className="funnel" data-testid="headline">
      <p className="plot-line"><b data-testid="h-site">{m2(siteM2)}</b> plot · {nSides} sides</p>
      <div className="steps3">
        <div className="tile"><span className="tl">1 · Buildable ground</span><b data-testid="h-buildable">{buildableM2 === null ? '–' : m2(buildableM2)}</b><i>after setbacks{maxFloors ? ` · 2:1 limit allows up to ${maxFloors} floors` : ''}. Geometry only.</i></div>
        <div className="tile"><span className="tl">2 · FAR allowance</span><b data-testid="h-theory">{m2(th)}</b><i>FAR 7 × plot. A ceiling, not a design.</i></div>
        <div className={`tile ${best > 0 ? "hl" : ""}`}><span className="tl">3 · Best generated design</span><b data-testid="h-best">{best > 0 ? m2(best) : 'none found'}</b><i>{best > 0 ? `${pct((100 * best) / th)} of the allowance. Not proven optimal.` : 'The three strategies tried all failed.'}</i></div>
      </div>
    </section>
  );
}

function Cards({ designs, selected, onSelect, theory, siteM2 }: { designs: GeneratedDesign[]; selected: string; onSelect(id: string): void; theory: number; siteM2: number }) {
  return (
    <div className="cards" role="group" aria-label="Generated designs">
      {designs.map((g, i) => {
        const on = g.design.id === selected, gfa = gfaShown(g);
        return (
          <button key={g.design.id} className={`card ${on ? 'on' : ''}`} onClick={() => onSelect(g.design.id)} aria-pressed={on} data-testid={`pick-${i}`}>
            <span className="card-top"><span className="dl">{LETTER[i]}</span><Silhouette strategy={g.strategy} /></span>
            <b className="card-name">{g.design.name}</b>
            <small className="card-desc">{DESCRIPTOR[g.strategy]}</small>
            <span className="card-num">{m2(gfa)}</span>
            <span className="card-sub">{pct((100 * gfa) / theory)} of FAR allowance</span>
            <span className="pills"><i>{g.metrics.floors} floors</i><i>{m(g.metrics.topHeightM)}</i><i>{pct((100 * g.metrics.footprintM2) / siteM2)} footprint</i><i>{pct(g.metrics.openSpacePct)} open</i></span>
          </button>
        );
      })}
    </div>
  );
}

function Compare({ designs, selected, siteM2, type, theory }: { designs: GeneratedDesign[]; selected: string; siteM2: number; type: BuildingType; theory: number }) {
  const rows: { label: string; get(g: GeneratedDesign): string }[] = [
    { label: 'Floors', get: (g) => String(g.metrics.floors) },
    { label: 'Roof deck / top', get: (g) => `${m(g.metrics.deckHeightM)} / ${m(g.metrics.topHeightM)}` },
    { label: 'Footprint', get: (g) => `${m2(g.metrics.footprintM2)} (${pct((100 * g.metrics.footprintM2) / siteM2)})` },
    { label: 'Floor area', get: (g) => m2(gfaShown(g)) },
    { label: 'FAR used', get: (g) => `${fmt1(gfaShown(g) / siteM2)} of 7 (${pct((100 * gfaShown(g)) / theory)})` },
    { label: 'Open space', get: (g) => `${m2(g.metrics.openSpaceM2)} (${pct(g.metrics.openSpacePct)})` },
    { label: type === 'hotel' ? 'Rooms (est.)' : type === 'condo' ? 'Units (est.)' : 'Class', get: (g) => (type === 'office' ? (g.metrics.regime === 'H' ? 'High-rise rules' : 'Under 23 m') : String(unitsEstimate(type, g.metrics.gfaM2))) },
    { label: 'Fire lane', get: (g) => (g.metrics.regime === 'H' ? m2(g.metrics.fireLaneM2) : 'not required') },
    { label: 'Checks', get: (g) => { const c = g.report.checks; return `${c.filter((x) => x.status === 'fail').length} fail · ${c.filter((x) => x.status === 'requires_verification').length} verify`; } },
  ];
  return (
    <details className="compare-box" data-testid="compare">
      <summary>Compare in detail</summary>
      <table className="compare">
        <thead><tr><th scope="col"><span className="sr">Measure</span></th>{designs.map((g, i) => <th scope="col" key={g.design.id}>{LETTER[i]} · {g.design.name}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th>{designs.map((g) => <td key={g.design.id} className={g.design.id === selected ? 'sel' : ''}>{r.get(g)}</td>)}</tr>)}</tbody>
      </table>
    </details>
  );
}

function Floors({ g, siteM2 }: { g: GeneratedDesign; siteM2: number }) {
  const floors = g.design.buildings.flatMap((b) => b.floors).sort((a, b) => b.level - a.level);
  let cum = 0; const cumBy = new Map<number, number>();
  for (const f of [...floors].reverse()) { cum = r1(cum + floorShown(f)); cumBy.set(f.level, cum); }
  return (
    <div>
      <table className="floors" data-testid="floors">
        <thead><tr><th scope="col">Floor</th><th scope="col">Slab top</th><th scope="col">Area</th><th scope="col">Running total</th></tr></thead>
        <tbody>{floors.map((f) => <tr key={f.level}><td>{f.level}</td><td>{m(f.z1M)}</td><td>{floorShown(f).toLocaleString('en-GB', { minimumFractionDigits: 1 })} m²</td><td>{cumBy.get(f.level)!.toLocaleString('en-GB', { minimumFractionDigits: 1 })} m²</td></tr>)}</tbody>
        <tfoot><tr><td colSpan={2}>Total, {floors.length} floors</td><td data-testid="floors-total">{cum.toLocaleString('en-GB', { minimumFractionDigits: 1 })} m²</td><td>{pct((100 * cum) / (7 * siteM2))} of allowance</td></tr></tfoot>
      </table>
      <p className="muted small">Areas are shown to 0.1 m². Every total on this page is the sum of these rounded floor areas, so they reconcile. The rule checks use exact areas.</p>
    </div>
  );
}

export function Notes({ notAssessed }: { notAssessed: string[] }) {
  return (
    <div className="assume" data-testid="assumptions">
      <h3>How to read the numbers</h3>
      <ol className="read">
        <li><b>Buildable ground</b> is what the setbacks leave of the plot, and the 2:1 height limit cuts it down with height. It is geometry only.</li>
        <li><b>FAR allowance</b> is 7 × plot area, the most floor area the FAR permits. Real designs rarely reach it, because open space, setbacks, height and fire access all take room.</li>
        <li><b>Generated designs</b> are concept massings that pass every modelled rule. "Best generated design" is the larger of the two shown, not a proven maximum.</li>
      </ol>
      <h3>Assumptions</h3>
      <dl>{ASSUMPTIONS.map((a) => <div key={a.head}><dt>{a.head}</dt><dd>{a.body}</dd></div>)}</dl>
      <details className="na" data-testid="not-assessed">
        <summary>Not assessed ({NOT_ASSESSED.length}) · never shown as passed</summary>
        <ul>{NOT_ASSESSED.map((n) => <li key={n.id}><b>{n.id}</b> {n.title}<small>{n.why}</small></li>)}</ul>
        {notAssessed.length > 0 && <p className="muted small">Rule IDs the engine reports as not assessed: {notAssessed.join(', ')}.</p>}
      </details>
      <h3>Data and licences</h3>
      <p className="small">Buildings and roads: © OpenStreetMap contributors, ODbL 1.0, snapshot baked into this app for the Asoke to Thonglor strip. Outside that strip only low-detail basemap buildings are drawn, with height unknown unless OSM tags it. Basemap: OpenFreeMap with OpenMapTiles data. Surrounding heights are OSM-reported, derived from storeys × 3.2 m, or estimated from building type; they are not surveyed.</p>
    </div>
  );
}

export function Results({ outcome, siteM2, nSides, type, selectedId, onSelect, edgeLabel, stale, buildableM2, maxFloors, focusKey, focusNote, onFocus }: {
  outcome: PlanOutcome; siteM2: number; nSides: number; type: BuildingType; selectedId: string | null; onSelect(id: string): void; edgeLabel(i: number): string; stale: boolean;
  buildableM2: number | null; maxFloors: number | null; focusKey: string | null; focusNote: string | null; onFocus(c: CheckResult | null): void;
}) {
  const [tab, setTab] = useState<'checks' | 'floors' | 'notes'>('checks');
  const sel = outcome.designs.find((d) => d.design.id === selectedId) ?? outcome.designs[0] ?? null;
  const one = outcome.designs.length === 1, none = outcome.designs.length === 0;
  const best = Math.max(0, ...outcome.designs.map(gfaShown));
  void checkKey;
  return (
    <div className={stale ? 'results stale' : 'results'} aria-busy={stale}>
      <Funnel siteM2={siteM2} outcome={outcome} buildableM2={buildableM2} maxFloors={maxFloors} best={best} nSides={nSides} />
      {(one || none) && (
        <div className={`callout ${none ? 'bad' : 'warn'}`} data-testid="explain" role="note">
          <b><IconWarn /> {none ? 'No feasible design found' : 'Only one feasible design found'}</b>
          <ul>{outcome.explanation.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
      {!none && <>
        <h2 className="sec">Generated designs</h2>
        <Cards designs={outcome.designs} selected={sel!.design.id} onSelect={onSelect} theory={outcome.theoretical.gfaM2} siteM2={siteM2} />
        <Compare designs={outcome.designs} selected={sel!.design.id} siteM2={siteM2} type={type} theory={outcome.theoretical.gfaM2} />
      </>}
      {sel && (
        <>
          <div className="why" data-testid="why">
            <b>What limits {sel.design.name}</b>
            <ul>{sel.limitedBy.map((l, i) => <li key={i}>{l}</li>)}</ul>
            {outcome.designs.length === 2 && <p className="muted small">{outcome.explanation[0]}</p>}
          </div>
          <div className="rollup" data-testid="rollup"><StatusChip s={sel.report.rollup} /> <span>{bannerText(sel.report)} Zoning is confirmed by you, not verified.</span></div>
          <div className="tabs" role="tablist" aria-label="Details">
            {([['checks', `Checklist · ${sel.report.checks.length}`], ['floors', 'Floors'], ['notes', 'Notes and data']] as const).map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} data-testid={`tab-${id}`}>{l}</button>)}
          </div>
          {tab === 'checks' && <Checklist checks={sel.report.checks} edgeLabel={edgeLabel} focusKey={focusKey} focusNote={focusNote} onFocus={onFocus} />}
          {tab === 'floors' && <Floors g={sel} siteM2={siteM2} />}
          {tab === 'notes' && <Notes notAssessed={sel.report.notAssessed} />}
        </>
      )}
      {none && <Notes notAssessed={[]} />}
    </div>
  );
}
