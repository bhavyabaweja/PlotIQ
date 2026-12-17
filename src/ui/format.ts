const n0 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const n1 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const n2 = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
export const fmt0 = (v: number) => n0.format(v);
export const fmt1 = (v: number) => n1.format(v);
export const fmt2 = (v: number) => n2.format(v);
export const m2 = (v: number) => `${n0.format(v)} m²`;
export const m = (v: number) => `${n1.format(v)} m`;
export const pct = (v: number) => `${n0.format(v)}%`;
export function value(v: number | undefined, unit?: string): string {
  if (v === undefined) return '';
  const s = Math.abs(v) >= 1000 ? n0.format(v) : Math.abs(v) >= 10 ? n1.format(v) : n2.format(v);
  return unit ? `${s} ${unit.replace('m2', 'm²')}` : s;
}
