import { useState } from 'react';
import { bannerText } from '../engine/evaluate';
import type { PlanOutcome, GeneratedDesign, Metrics } from '../engine/generate/generate';
import type { BuildingType, Floor } from '../engine/model/types';
import { unitsEstimate } from '../engine/rules/programme';
import { ASSUMPTIONS } from './assumptions';
import { Checklist, StatusChip } from './Checklist';
import { fmt0, fmt1, m, m2, pct } from './format';

const ringArea = (r: [number, number][]) => Math.abs(r.reduce((a, p, i) => a + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0)) / 2;
export const floorArea = (f: Floor) => f.rings.reduce((s, r) => s + ringArea(r), 0);
const LETTER = ['A', 'B'];

function Headline({ siteM2, outcome, shown }: { siteM2: number; outcome: PlanOutcome; shown: Metrics | null }) {
  const best = outcome.achievable.bestGfaM2;
  return (
    <div className="headline" data-testid="headline">
      <div><span>Plot area</span><b data-testid="h-site">{m2(siteM2)}</b></div>
      <div><span>FAR allowance (7 × plot)</span><b data-testid="h-theory">{m2(outcome.theoretical.gfaM2)}</b></div>
      <div><span>Best achievable here</span><b data-testid="h-best">{best > 0 ? m2(best) : 'none'}</b>{best > 0 && <i>{pct(100 * outcome.achievable.shareOfTheoretical)} of allowance</i>}</div>
      {shown && <div className="sel"><span>Selected design</span><b data-testid="h-gfa">{m2(shown.gfaM2)}</b><i>FAR {fmt1(shown.far)} of 7 · {pct((100 * shown.gfaM2) / outcome.theoretical.gfaM2)} used</i></div>}
    </div>
  );
}

function Compare({ designs, selected, onSelect, siteM2, type, theory }: { designs: GeneratedDesign[]; selected: string; onSelect(id: string): void; siteM2: number; type: BuildingType; theory: number }) {
  const rows: { label: string; get(g: GeneratedDesign): string; hint?: string }[] = [
    { label: 'Floors', get: (g) => String(g.metrics.floors) },
    { label: 'Roof deck / top', get: (g) => `${m(g.metrics.deckHeightM)} / ${m(g.metrics.topHeightM)}` },
    { label: 'Footprint', get: (g) => `${m2(g.metrics.footprintM2)} (${pct((100 * g.metrics.footprintM2) / siteM2)} of plot)` },
    { label: 'Floor area', get: (g) => m2(g.metrics.gfaM2) },
    { label: 'FAR used', get: (g) => `${fmt1(g.metrics.far)} of 7 (${pct((100 * g.metrics.gfaM2) / theory)})` },
    { label: 'Open space', get: (g) => `${m2(g.metrics.openSpaceM2)} (${pct(g.metrics.openSpacePct)})` },
    { label: type === 'hotel' ? 'Rooms (estimate)' : type === 'condo' ? 'Units (estimate)' : 'Class', get: (g) => (type === 'office' ? (g.metrics.regime === 'H' ? 'High-rise rules' : 'Under 23 m') : String(unitsEstimate(type, g.metrics.gfaM2))) },
    { label: 'Fire lane', get: (g) => (g.metrics.regime === 'H' ? m2(g.metrics.fireLaneM2) : 'not required') },
    { label: 'Checks', get: (g) => { const c = g.report.checks; return `${c.filter((x) => x.status === 'fail').length} fail · ${c.filter((x) => x.status === 'requires_verification').length} verify`; } },
  ];
  return (
    <table className="compare" data-testid="compare">
      <thead><tr><th />{designs.map((g, i) => (
        <th key={g.design.id}><button className={g.design.id === selected ? 'on' : ''} data-testid={`pick-${i}`} onClick={() => onSelect(g.design.id)} aria-pressed={g.design.id === selected}>
          <span className="dl">{LETTER[i]}</span>{g.design.name}<small>{g.metrics.regime === 'H' ? 'High-rise rules' : 'Low-rise rules'}</small></button></th>))}</tr></thead>
      <tbody>{rows.map((r) => <tr key={r.label}><th>{r.label}</th>{designs.map((g) => <td key={g.design.id} className={g.design.id === selected ? 'sel' : ''}>{r.get(g)}</td>)}</tr>)}</tbody>
    </table>
  );
}

function Floors({ g, siteM2 }: { g: GeneratedDesign; siteM2: number }) {
  const floors = g.design.buildings.flatMap((b) => b.floors).sort((a, b) => b.level - a.level);
  let cum = 0; const cumBy = new Map<number, number>();
  for (const f of [...floors].reverse()) { cum += floorArea(f); cumBy.set(f.level, cum); }
  return (
    <table className="floors" data-testid="floors">
      <thead><tr><th>Floor</th><th>Slab top</th><th>Area</th><th>Running total</th></tr></thead>
      <tbody>{floors.map((f) => <tr key={f.level}><td>{f.level}</td><td>{m(f.z1M)}</td><td>{m2(floorArea(f))}</td><td>{m2(cumBy.get(f.level)!)}</td></tr>)}</tbody>
      <tfoot><tr><td colSpan={2}>Total, {floors.length} floors</td><td data-testid="floors-total">{m2(cum)}</td><td>{pct((100 * cum) / (7 * siteM2))} of the FAR allowance</td></tr></tfoot>
    </table>
  );
}

export function Results({ outcome, siteM2, type, selectedId, onSelect, edgeLabel, stale }: {
  outcome: PlanOutcome; siteM2: number; type: BuildingType; selectedId: string | null; onSelect(id: string): void; edgeLabel(i: number): string; stale: boolean;
}) {
  const [tab, setTab] = useState<'checks' | 'floors' | 'assume'>('checks');
  const sel = outcome.designs.find((d) => d.design.id === selectedId) ?? outcome.designs[0] ?? null;
  const one = outcome.designs.length === 1, none = outcome.designs.length === 0;
  return (
    <div className={stale ? 'results stale' : 'results'}>
      <Headline siteM2={siteM2} outcome={outcome} shown={sel?.metrics ?? null} />
      {(one || none) && (
        <div className={`callout ${none ? 'bad' : 'warn'}`} data-testid="explain">
          <b>{none ? 'No feasible concept design on this plot' : 'Only one feasible concept design'}</b>
          <ul>{outcome.explanation.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
      {!none && <Compare designs={outcome.designs} selected={sel!.design.id} onSelect={onSelect} siteM2={siteM2} type={type} theory={outcome.theoretical.gfaM2} />}
      {sel && (
        <>
          <div className="why" data-testid="why">
            <div><b>What limits {sel.design.name}</b><ul>{sel.limitedBy.map((l, i) => <li key={i}>{l}</li>)}</ul></div>
            {outcome.designs.length === 2 && <p className="muted small">{outcome.explanation[0]}</p>}
          </div>
          <div className="rollup" data-testid="rollup"><StatusChip s={sel.report.rollup} /> <span>{bannerText(sel.report)}</span></div>
          <nav className="tabs">
            {([['checks', `Checklist (${sel.report.checks.length})`], ['floors', 'Floors'], ['assume', 'Assumptions']] as const).map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)} data-testid={`tab-${id}`}>{l}</button>)}
          </nav>
          {tab === 'checks' && <Checklist checks={sel.report.checks} edgeLabel={edgeLabel} />}
          {tab === 'floors' && <Floors g={sel} siteM2={siteM2} />}
          {tab === 'assume' && <Assumptions notAssessed={sel.report.notAssessed} />}
        </>
      )}
      {none && <Assumptions notAssessed={[]} />}
    </div>
  );
}

export function Assumptions({ notAssessed }: { notAssessed: string[] }) {
  return (
    <div className="assume" data-testid="assumptions">
      <dl>{ASSUMPTIONS.map((a) => <div key={a.head}><dt>{a.head}</dt><dd>{a.body}</dd></div>)}</dl>
      {notAssessed.length > 0 && <p className="muted small">Rules in the matrix not assessed yet and never shown as passed: {notAssessed.join(', ')}.</p>}
    </div>
  );
}
void fmt0;
