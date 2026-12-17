import { useMemo, useState } from 'react';
import type { CheckResult, Status } from '../engine/model/types';
import { value } from './format';

const ORDER: Status[] = ['fail', 'requires_verification', 'pass', 'not_applicable'];
export const STATUS_LABEL: Record<Status, string> = { fail: 'Fail', requires_verification: 'Verify', pass: 'Pass', not_applicable: 'N/A' };
export const StatusChip = ({ s }: { s: Status }) => <span className={`st st-${s}`}>{STATUS_LABEL[s]}</span>;

/** A passing check that sits at its limit is what shapes the design. */
export function atLimit(c: CheckResult): boolean {
  if (c.status !== 'pass' || c.measured === undefined || c.limit === undefined || c.limit === 0) return false;
  return Math.abs(c.measured - c.limit) <= Math.max(0.02 * Math.abs(c.limit), 0.05);
}
const key = (c: CheckResult) => `${c.ruleId}|${c.part ?? ''}|${c.buildingId ?? ''}|${c.edge ?? ''}`;

export function Checklist({ checks, edgeLabel }: { checks: CheckResult[]; edgeLabel(i: number): string }) {
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const counts = useMemo(() => Object.fromEntries(ORDER.map((s) => [s, checks.filter((c) => c.status === s).length])) as Record<Status, number>, [checks]);
  const rows = useMemo(() => [...checks].filter((c) => filter === 'all' || c.status === filter)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || Number(atLimit(b)) - Number(atLimit(a))), [checks, filter]);
  const toggle = (k: string) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <div data-testid="checklist">
      <div className="filters">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All {checks.length}</button>
        {ORDER.map((s) => <button key={s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)} data-testid={`filter-${s}`}>{STATUS_LABEL[s]} {counts[s]}</button>)}
      </div>
      <ul className="checks">
        {rows.map((c) => {
          const k = key(c), isOpen = open.has(k);
          return (
            <li key={k} className={`chk ${c.status}`}>
              <button className="chk-head" onClick={() => toggle(k)} aria-expanded={isOpen}>
                <StatusChip s={c.status} />
                <span className="chk-title"><b>{c.ruleId}{c.part ? ` · ${c.part}` : ''}</b> {c.title}{c.edge !== undefined ? ` — edge ${c.edge + 1}` : ''}</span>
                {c.measured !== undefined && c.limit !== undefined && <span className="chk-val">{value(c.measured, c.unit)} <i>vs</i> {value(c.limit, c.unit)}</span>}
                {atLimit(c) && <span className="binding" title="Passes with almost no margin: this rule shapes the design">at limit</span>}
              </button>
              {isOpen && (
                <div className="chk-body">
                  <p>{c.message}</p>
                  <dl>
                    {c.measured !== undefined && <><dt>Measured</dt><dd>{value(c.measured, c.unit)}</dd></>}
                    {c.limit !== undefined && <><dt>Limit</dt><dd>{value(c.limit, c.unit)}</dd></>}
                    {c.edge !== undefined && <><dt>Plot edge</dt><dd>{edgeLabel(c.edge)}</dd></>}
                    <dt>Source</dt><dd>{c.citation}</dd>
                  </dl>
                </div>
              )}
            </li>
          );
        })}
        {rows.length === 0 && <li className="muted small pad">No checks with this status.</li>}
      </ul>
    </div>
  );
}
