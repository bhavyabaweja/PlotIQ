import { useMemo, useState } from 'react';
import type { CheckResult, Status } from '../engine/model/types';
import { IconChevron, IconPin } from './icons';
import { value } from './format';

const ORDER: Status[] = ['fail', 'requires_verification', 'pass', 'not_applicable'];
export const STATUS_LABEL: Record<Status, string> = { fail: 'Fail', requires_verification: 'Verify', pass: 'Pass', not_applicable: 'N/A' };
export const StatusChip = ({ s }: { s: Status }) => <span className={`st st-${s}`}>{STATUS_LABEL[s]}</span>;

/** A passing check that sits at its limit is what shapes the design. */
export function atLimit(c: CheckResult): boolean {
  if (c.status !== 'pass' || c.measured === undefined || c.limit === undefined || c.limit === 0) return false;
  return Math.abs(c.measured - c.limit) <= Math.max(0.02 * Math.abs(c.limit), 0.05);
}
export const checkKey = (c: CheckResult) => `${c.ruleId}|${c.part ?? ''}|${c.buildingId ?? ''}|${c.edge ?? ''}`;

export const CATEGORIES: { id: string; title: string; hint: string; ids: string[] }[] = [
  { id: 'area', title: 'Floor area and open space', hint: 'FAR, open-space ratios, planting', ids: ['Z9', 'Z11', 'O1', 'O2', 'O3', 'O4', 'O5', 'O6', 'O8', 'Z12'] },
  { id: 'setback', title: 'Setbacks and spacing', hint: 'Distances from roads and neighbours', ids: ['S1', 'S2', 'S3', 'S4', 'S6', 'S8', 'O7', 'S7', 'S13'] },
  { id: 'height', title: 'Height and building class', hint: '2:1 limit, 23 m and 10,000 m² thresholds', ids: ['H1', 'H5', 'H6', 'H8', 'S12'] },
  { id: 'access', title: 'Fire access and frontage', hint: 'Fire lane, road frontage, building line', ids: ['S9', 'S10', 'S11', 'S14', 'S17', 'S18'] },
  { id: 'use', title: 'Use, approvals and other duties', hint: 'Permitted use, hotel gate, EIA, items outside a massing tool', ids: [] },
  { id: 'integrity', title: 'Model integrity', hint: 'Floors inside the plot, valid shapes', ids: ['X1'] },
];
const catOf = (c: CheckResult) => (CATEGORIES.find((k) => k.ids.includes(c.ruleId)) ?? CATEGORIES[4]).id;

export function Checklist({ checks, edgeLabel, focusKey, focusNote, onFocus }: {
  checks: CheckResult[]; edgeLabel(i: number): string; focusKey: string | null; focusNote: string | null; onFocus(c: CheckResult | null): void;
}) {
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [openCats, setOpenCats] = useState<Set<string> | null>(null);
  const counts = useMemo(() => Object.fromEntries(ORDER.map((s) => [s, checks.filter((c) => c.status === s).length])) as Record<Status, number>, [checks]);
  const shown = useMemo(() => checks.filter((c) => filter === 'all' || c.status === filter), [checks, filter]);
  const groups = useMemo(() => CATEGORIES.map((k) => ({ ...k, rows: shown.filter((c) => catOf(c) === k.id).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || Number(atLimit(b)) - Number(atLimit(a))) })).filter((g) => g.rows.length), [shown]);
  // categories with a failure start open; the user's own choice wins afterwards
  const isOpen = (g: (typeof groups)[number]) => (openCats ? openCats.has(g.id) : g.rows.some((c) => c.status === 'fail') || filter !== 'all');
  const toggleCat = (g: (typeof groups)[number]) => setOpenCats((prev) => { const base = prev ?? new Set(groups.filter(isOpen).map((x) => x.id)); const n = new Set(base); if (n.has(g.id)) n.delete(g.id); else n.add(g.id); return n; });

  return (
    <div data-testid="checklist">
      <div className="filters" role="group" aria-label="Filter checks by status">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All {checks.length}</button>
        {ORDER.map((s) => <button key={s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)} data-testid={`filter-${s}`}>{STATUS_LABEL[s]} {counts[s]}</button>)}
      </div>
      <p className="muted small hint-line">Select a row to show the restriction it describes on the map.</p>
      {groups.map((g) => {
        const open = isOpen(g);
        const worst = ORDER.find((s) => g.rows.some((c) => c.status === s))!;
        return (
          <section className="cat" key={g.id} data-testid={`cat-${g.id}`}>
            <button className="cat-head" onClick={() => toggleCat(g)} aria-expanded={open}>
              <IconChevron open={open} />
              <span className="cat-title"><b>{g.title}</b><small>{g.hint}</small></span>
              <span className="cat-n">{g.rows.length}</span><StatusChip s={worst} />
            </button>
            {open && (
              <ul className="checks">
                {g.rows.map((c) => {
                  const k = checkKey(c), sel = focusKey === k;
                  return (
                    <li key={k} className={`chk ${c.status} ${sel ? 'focused' : ''}`}>
                      <button className="chk-head" onClick={() => onFocus(sel ? null : c)} aria-expanded={sel}>
                        <StatusChip s={c.status} />
                        <span className="chk-title"><b>{c.ruleId}{c.part ? ` · ${c.part}` : ''}</b> {c.title}{c.edge !== undefined ? ` · side ${c.edge + 1}` : ''}</span>
                        {c.measured !== undefined && c.limit !== undefined && <span className="chk-val">{value(c.measured, c.unit)} <i>vs</i> {value(c.limit, c.unit)}</span>}
                        {atLimit(c) && <span className="binding" title="Passes with almost no margin: this rule shapes the design">at limit</span>}
                      </button>
                      {sel && (
                        <div className="chk-body">
                          {focusNote && <p className="onmap"><IconPin /> {focusNote}</p>}
                          <p>{c.message}</p>
                          <dl>
                            {c.measured !== undefined && <><dt>Measured</dt><dd>{value(c.measured, c.unit)}</dd></>}
                            {c.limit !== undefined && <><dt>Limit</dt><dd>{value(c.limit, c.unit)}</dd></>}
                            {c.edge !== undefined && <><dt>Plot side</dt><dd>{edgeLabel(c.edge)}</dd></>}
                            <dt>Source</dt><dd>{c.citation}</dd>
                          </dl>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      {groups.length === 0 && <p className="muted small pad">No checks with this status.</p>}
    </div>
  );
}
