// Independent validator (D-15, D-26). Shares NO geometry code with evaluate.ts and uses NO boolean-operation library
// (production uses polygon-clipping). It has its own exact predicates, classification and setback tables, and never samples points:
//   containment  = every piece of every ring edge, cut at all plot-edge crossings, lies in the plot (or within 1 mm of it).
//                  The plot is simply connected, so its boundary being inside the plot is enough for the interior.
//   overlap and covered area = exact trapezoid strip sweep over every vertex and every edge crossing
//   distance     = exact segment-to-segment distance of every ring edge to every plot edge
//   2:1 envelope = the limit is linear in position, so its minimum over a polygon is at a vertex (exact)
// Only the plain data types are shared with the production code.
import type { Design, EdgeSpec, Plot, Status } from '../model/types';

type P = [number, number];
export interface IndependentCheck { key: string; status: Status; measured?: number }

const shoelace = (r: P[]) => { let s = 0; for (let i = 0; i < r.length; i++) { const q = r[(i + 1) % r.length]; s += r[i][0] * q[1] - q[0] * r[i][1]; } return s / 2; };

function distPointSeg(p: P, a: P, b: P): number {
  const abx = b[0] - a[0], aby = b[1] - a[1];
  if (abx === 0 && aby === 0) return Math.sqrt((p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2); // zero-length edge
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby)));
  const qx = a[0] + u * abx, qy = a[1] + u * aby;
  return Math.sqrt((p[0] - qx) ** 2 + (p[1] - qy) ** 2);
}
function segmentsCross(a: P, b: P, c: P, d: P): boolean {
  const s = (p: P, q: P, r: P) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
}
function distSegSeg(a: P, b: P, c: P, d: P): number {
  if (segmentsCross(a, b, c, d)) return 0;
  return Math.min(distPointSeg(a, c, d), distPointSeg(b, c, d), distPointSeg(c, a, b), distPointSeg(d, a, b));
}
function ringToSeg(ring: P[], a: P, b: P): number {
  let m = Infinity;
  for (let i = 0; i < ring.length; i++) m = Math.min(m, distSegSeg(ring[i], ring[(i + 1) % ring.length], a, b));
  return m;
}

// own copy of the road setback table (matrix S1-S4)
function roadSetback(w: number, tall: boolean): { id: string; d: number } {
  let best = { id: 'S1', d: 0 };
  const take = (id: string, d: number) => { if (d > best.d) best = { id, d }; };
  if (w < 6) take('S1', 3 - w / 2);
  if (tall) { if (w < 10) take('S2', 6 - w / 2); else if (w <= 20) take('S3', w / 10); else take('S4', 2); }
  return best;
}

/** Containment tolerance: the engine snaps to a 1 mm grid, so a region vertex on a diagonal plot edge may sit up to ~0.7 mm off the true line. */
export const CONTAIN_TOL_M = 0.001;
export const OVERLAP_TOL_M2 = 0.05;

function pointInPolygon(p: P, poly: P[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const distToRing = (p: P, ring: P[]) => { let d = Infinity; for (let i = 0; i < ring.length; i++) d = Math.min(d, distPointSeg(p, ring[i], ring[(i + 1) % ring.length])); return d; };
const inOrNear = (p: P, plot: P[]) => pointInPolygon(p, plot) || distToRing(p, plot) <= CONTAIN_TOL_M;

/** Parameters t in (0,1) at which segment a-b meets segment c-d (a crossing, a touch, or the ends of a collinear overlap). */
function meetParams(a: P, b: P, c: P, d: P): number[] {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) > 1e-12) {
    const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t] : [];
  }
  const ts: number[] = [];
  const L = rx * rx + ry * ry;
  if (L === 0) return ts;
  for (const q of [c, d]) { const t = ((q[0] - a[0]) * rx + (q[1] - a[1]) * ry) / L; if (t > 0 && t < 1 && distPointSeg(q, a, b) < 1e-9) ts.push(t); }
  return ts;
}
/** Containment of a simple ring in a simple plot, to within CONTAIN_TOL_M. */
export function ringInsidePlot(ring: P[], plot: P[]): boolean {
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (!inOrNear(a, plot)) return false;
    const ts = [0, 1];
    for (let k = 0; k < plot.length; k++) ts.push(...meetParams(a, b, plot[k], plot[(k + 1) % plot.length]));
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] < 1e-12) continue;
      const t = (ts[k] + ts[k + 1]) / 2;
      if (!inOrNear([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], plot)) return false;
    }
  }
  return true;
}

/**
 * Area of { points where pick(insideFlags) } over a set of polygons, by trapezoid decomposition.
 * Strip boundaries are every vertex x and every edge-edge crossing x, so no two edges cross inside a strip and the
 * cross-section length varies linearly: each strip contributes exactly (L_left + L_right)/2 * width.
 */
export function sweepArea(polys: P[][], pick: (inside: boolean[]) => boolean): number {
  type E = { a: P; b: P; poly: number };
  const edges: E[] = [];
  polys.forEach((r, poly) => r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (p[0] !== q[0]) edges.push(p[0] < q[0] ? { a: p, b: q, poly } : { a: q, b: p, poly }); }));
  const xs = new Set<number>();
  for (const e of edges) { xs.add(e.a[0]); xs.add(e.b[0]); }
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
    const e = edges[i], f = edges[j];
    const rx = e.b[0] - e.a[0], ry = e.b[1] - e.a[1], sx = f.b[0] - f.a[0], sy = f.b[1] - f.a[1];
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-14) continue;
    const t = ((f.a[0] - e.a[0]) * sy - (f.a[1] - e.a[1]) * sx) / den, u = ((f.a[0] - e.a[0]) * ry - (f.a[1] - e.a[1]) * rx) / den;
    if (t > 0 && t < 1 && u > 0 && u < 1) xs.add(e.a[0] + t * rx);
  }
  const X = [...xs].sort((p, q) => p - q);
  const yAt = (e: E, x: number) => e.a[1] + ((x - e.a[0]) / (e.b[0] - e.a[0])) * (e.b[1] - e.a[1]);
  let area = 0;
  for (let k = 0; k + 1 < X.length; k++) {
    const x0 = X[k], x1 = X[k + 1], w = x1 - x0;
    if (w < 1e-12) continue;
    const xm = (x0 + x1) / 2;
    const span = edges.filter((e) => e.a[0] <= x0 && e.b[0] >= x1).sort((p, q) => yAt(p, xm) - yAt(q, xm));
    const inside = new Array<boolean>(polys.length).fill(false);
    for (let m = 0; m + 1 < span.length; m++) {
      inside[span[m].poly] = !inside[span[m].poly];
      if (pick(inside)) area += ((yAt(span[m + 1], x0) - yAt(span[m], x0)) + (yAt(span[m + 1], x1) - yAt(span[m], x1))) / 2 * w;
    }
  }
  return area;
}

export function validateIndependently(plot: Plot, design: Design, share: 'residential' | 'non-residential' = design.type === 'office' ? 'non-residential' : 'residential'): IndependentCheck[] {
  const out: IndependentCheck[] = [];
  const ring = plot.ring as P[];
  const A = Math.abs(shoelace(ring));
  const allRings: P[][] = [];
  let G = 0, maxFloor = 0, integrity = true;
  for (const b of design.buildings) for (const f of b.floors) {
    let fl = 0;
    for (const r of f.rings as P[][]) {
      allRings.push(r); fl += Math.abs(shoelace(r));
      if (!ringInsidePlot(r, ring)) integrity = false;
    }
    for (let i = 0; i < f.rings.length; i++) for (let j = i + 1; j < f.rings.length; j++) if (sweepArea([f.rings[i] as P[], f.rings[j] as P[]], (z) => z[0] && z[1]) > OVERLAP_TOL_M2) integrity = false;
    G += fl; maxFloor = Math.max(maxFloor, fl);
    if (!(f.z1M > f.z0M) || f.z0M < 0) integrity = false;
  }
  out.push({ key: 'X1', status: integrity ? 'pass' : 'fail' });

  // FAR with a 1e-9 relative band; exact for snapped axis-aligned input
  out.push({ key: 'Z9', status: G <= 7 * A + 1e-9 ? 'pass' : 'fail', measured: G });
  const distinct = [...new Map(allRings.map((r) => [JSON.stringify(r), r])).values()];
  const covered = distinct.length ? sweepArea([ring, ...distinct], (z) => z[0] && z.slice(1).some(Boolean)) : 0;
  const open = A - covered;
  const pct = share === 'residential' ? 0.3 : 0.1;
  const tol = 1e-9;
  const osr = open >= 0.045 * G - tol, site = open >= pct * A - tol, floor = open >= pct * maxFloor - tol;
  out.push({ key: 'Z11', status: osr ? 'pass' : 'fail', measured: open });
  if (share === 'residential') { out.push({ key: 'O1', status: site ? 'pass' : 'fail' }); out.push({ key: 'O2', status: floor ? 'pass' : 'fail' }); }
  else out.push({ key: 'O3', status: site && floor ? 'pass' : 'fail' });
  out.push({ key: 'O4', status: osr && site && floor ? 'pass' : 'fail' });
  out.push({ key: 'O6', status: osr && site && floor ? 'pass' : 'fail', measured: covered });

  for (const b of design.buildings) {
    const storeys = new Set(b.floors.map((f) => f.level)).size;
    const deck = Math.max(0, ...b.floors.map((f) => f.z1M));
    const top = deck + design.parapetM;
    let tot = 0, mx = 0;
    for (const f of b.floors) { const a = f.rings.reduce((s, r) => s + Math.abs(shoelace(r as P[])), 0); tot += a; mx = Math.max(mx, a); }
    const high = Math.round(deck * 1000) >= 23000;
    const xl = tot >= 10000 - 1e-9 || mx >= 10000 - 1e-9;
    const regimeH = high || xl;
    const tall = storeys > 2 || Math.round(top * 1000) > 8000;
    plot.edges.forEach((e: EdgeSpec, i) => {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      let need: { id: string; d: number };
      if (e.role === 'neighbour') need = regimeH ? { id: 'S8', d: 6 } : { id: 'S6', d: Math.round(top * 1000) > 9000 ? 3 : 2 };
      else {
        // planned-line inset, computed from the left (inward) normal by cross product
        let inset = 0;
        if (e.planned) {
          const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
          const dist = (p: P) => ((c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0])) / len;
          inset = Math.max(0, Math.min(dist(e.planned.a as P), dist(e.planned.b as P)));
        }
        const rs = roadSetback((e.rowM ?? 0) + inset, tall);
        need = { id: rs.id, d: rs.d + inset };
        if (inset > 0 && need.d === inset) need = { id: 'Z14', d: inset };
        if (regimeH && 6 + inset > need.d) need = { id: 'S8', d: 6 + inset };
      }
      if (need.d === 0) { out.push({ key: `${e.role === 'road' ? 'S1' : 'S6'}|${b.id}|${i}`, status: 'not_applicable' }); return; }
      let m = Infinity;
      for (const f of b.floors) for (const r of f.rings as P[][]) m = Math.min(m, ringToSeg(r, a, c));
      out.push({ key: `${need.id}|${b.id}|${i}`, status: m >= need.d - 0.0005 ? 'pass' : 'fail', measured: m });
    });
    // 2:1 envelope: distance to the opposite boundary via the cross-product line distance
    const roads = plot.edges.map((e, i) => ({ e, i })).filter((x) => x.e.role === 'road');
    if (roads.length) {
      let worst = Infinity;
      for (const f of b.floors) for (const r of f.rings as P[][]) for (const v of r) {
        let lim = Infinity;
        for (const { e, i } of roads) {
          const a = ring[i], c = ring[(i + 1) % ring.length];
          const inward = ((c[0] - a[0]) * (v[1] - a[1]) - (c[1] - a[1]) * (v[0] - a[0])) / Math.hypot(c[0] - a[0], c[1] - a[1]);
          lim = Math.min(lim, 2 * (e.rowM! + inward));
        }
        worst = Math.min(worst, lim - (f.z1M + design.parapetM));
      }
      out.push({ key: `H1|${b.id}`, status: worst >= -0.001 ? 'pass' : 'fail', measured: worst });
    }
  }
  return out;
}

/** Compare the validator with a production report. Returns human-readable disagreements (empty = agree). */
export function disagreements(report: { checks: { ruleId: string; status: Status; buildingId?: string; edge?: number }[] }, indep: IndependentCheck[]): string[] {
  const prodKey = (c: { ruleId: string; buildingId?: string; edge?: number }) => (c.edge !== undefined ? `${c.ruleId}|${c.buildingId}|${c.edge}` : c.ruleId === 'H1' && c.buildingId ? `H1|${c.buildingId}` : c.ruleId);
  const prod = new Map(report.checks.map((c) => [prodKey(c), c.status]));
  const diffs: string[] = [];
  for (const i of indep) {
    const p = prod.get(i.key);
    if (p === undefined) diffs.push(`validator-only check ${i.key}`);
    else if (p !== i.status) diffs.push(`${i.key}: production ${p}, validator ${i.status}`);
  }
  return diffs;
}
