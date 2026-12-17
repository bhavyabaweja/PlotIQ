// Largest axis-aligned rectangle inside a region, in a frame rotated to an edge of the plot.
// A raster search proposes it; exact polygon containment (region.ts) confirms it, shrinking until it is inside.
import type { Pt } from '../geo/crs';
import { difference, regionA2, type Region } from '../geo/region';

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export interface Frame { u: Pt; n: Pt }

const toFrame = (p: Pt, f: Frame): Pt => [p[0] * f.u[0] + p[1] * f.u[1], p[0] * f.n[0] + p[1] * f.n[1]];
export const fromFrame = (p: Pt, f: Frame): Pt => [p[0] * f.u[0] + p[1] * f.n[0], p[0] * f.u[1] + p[1] * f.n[1]];
const snap = (v: number) => Math.round(v * 1000) / 1000;
export const rectRing = (r: Rect, f: Frame): Pt[] =>
  ([[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]] as Pt[]).map((p) => fromFrame(p, f)).map((p) => [snap(p[0]), snap(p[1])] as Pt);

function inside(rings: Pt[][], x: number, y: number): boolean {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** True when the rectangle lies inside the region (exact up to the 1 mm grid). */
export function rectInside(rect: Rect, f: Frame, region: Region): boolean {
  return regionA2(difference([rectRing(rect, f)], region)) === 0;
}

/** Largest rectangle by raster search (cells fully inside), then verified exactly. Null when none of at least `minM2` fits. */
export function largestRect(region: Region, f: Frame, minM2: number, minWidthM = 0): Rect | null {
  const rings = region.map((r) => r.map((p) => toFrame(p, f)));
  let xmin = Infinity, ymin = Infinity, xmax = -Infinity, ymax = -Infinity;
  for (const r of rings) for (const p of r) { xmin = Math.min(xmin, p[0]); xmax = Math.max(xmax, p[0]); ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
  if (!(xmax > xmin)) return null;
  const cell = Math.max(0.5, Math.max(xmax - xmin, ymax - ymin) / 100);
  const nx = Math.ceil((xmax - xmin) / cell), ny = Math.ceil((ymax - ymin) / cell);
  const ok = (ix: number, iy: number) => {
    const x0 = xmin + ix * cell, y0 = ymin + iy * cell;
    return [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => inside(rings, x0 + a * cell, y0 + b * cell));
  };
  const h = new Array<number>(nx).fill(0);
  let best: { area: number; ix0: number; ix1: number; iy0: number; iy1: number } | null = null;
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) h[ix] = ok(ix, iy) ? h[ix] + 1 : 0;
    const st: number[] = [];
    for (let ix = 0; ix <= nx; ix++) {
      const cur = ix === nx ? 0 : h[ix];
      while (st.length && h[st[st.length - 1]] >= cur) {
        const hh = h[st.pop()!], left = st.length ? st[st.length - 1] + 1 : 0, w = ix - left, area = hh * w;
        if (hh > 0 && w * cell >= minWidthM && (!best || area > best.area)) best = { area, ix0: left, ix1: ix, iy0: iy - hh + 1, iy1: iy + 1 };
      }
      st.push(ix);
    }
  }
  if (!best) return null;
  let r: Rect = { x0: xmin + best.ix0 * cell, x1: xmin + best.ix1 * cell, y0: ymin + best.iy0 * cell, y1: ymin + best.iy1 * cell };
  // cells are fully inside, but a notch narrower than a cell can cut a corner: confirm exactly and shrink if needed
  for (let k = 0; k < 12 && !rectInside(r, f, region); k++) {
    const m = 0.03 * (k + 1);
    r = { x0: r.x0 + m, x1: r.x1 - m, y0: r.y0 + m, y1: r.y1 - m };
    if (r.x1 <= r.x0 || r.y1 <= r.y0) return null;
  }
  if (!rectInside(r, f, region) || (r.x1 - r.x0) * (r.y1 - r.y0) < minM2) return null;
  return r;
}

/** Slide the rectangle toward lower y (toward the road) as far as it stays inside the region. */
export function slideToFront(r: Rect, f: Frame, region: Region): Rect {
  const rings = region.map((q) => q.map((p) => toFrame(p, f)));
  let ymin = Infinity;
  for (const q of rings) for (const p of q) ymin = Math.min(ymin, p[1]);
  const at = (s: number): Rect => ({ x0: r.x0, x1: r.x1, y0: r.y0 - s, y1: r.y1 - s });
  let lo = 0, hi = Math.max(0, r.y0 - ymin);
  if (hi <= 0) return r;
  if (rectInside(at(hi), f, region)) return at(hi);
  for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (rectInside(at(mid), f, region)) lo = mid; else hi = mid; }
  return at(lo);
}

/** Scale about the midpoint of the front (low-y) edge, so the building stays against the road side. Never leaves the original rectangle. */
export function scaleAboutFront(r: Rect, k: number): Rect {
  const xc = (r.x0 + r.x1) / 2, w = (r.x1 - r.x0) * k, d = (r.y1 - r.y0) * k;
  return { x0: xc - w / 2, x1: xc + w / 2, y0: r.y0, y1: r.y0 + d };
}
