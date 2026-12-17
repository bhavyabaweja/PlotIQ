// Experiment 1: per-edge setback erosion on concave plots. Ground truth = brute-force distance field.
import { Clipper, JoinType, EndType, FillRule, Point64 } from 'clipper2-js';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import GeometryFactory from 'jsts/org/locationtech/jts/geom/GeometryFactory.js';
import Coordinate from 'jsts/org/locationtech/jts/geom/Coordinate.js';
import BufferOp from 'jsts/org/locationtech/jts/operation/buffer/BufferOp.js';
const jsts = { geom: { GeometryFactory, Coordinate }, operation: { buffer: { BufferOp } } };
const pc = require('polygon-clipping');

const S = 1000; // metres -> integer millimetres
const toPath = (pts) => pts.map(([x, y]) => new Point64(Math.round(x * S), Math.round(y * S)));
const fromPath = (p) => p.map((q) => [q.x / S, q.y / S]);
const area = (ring) => { let a = 0; for (let i = 0; i < ring.length; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]; a += x1 * y2 - x2 * y1; } return a / 2; };

function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function inPoly(p, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; }
const inPaths = (p, rings) => { let n = 0; for (const r of rings) if (inPoly(p, r)) n++; return n % 2 === 1; };

// --- Method A: Clipper2 (segment buffers, round caps, union, difference)
function erodeClipper(plot, d) {
  const stadiums = [];
  for (let i = 0; i < plot.length; i++) {
    const a = plot[i], b = plot[(i + 1) % plot.length];
    const out = Clipper.InflatePaths([toPath([a, b])], 2 * (d[i] + 0.002) * S, JoinType.Round, EndType.Round, 2, 2);
    stadiums.push(...out);
  }
  const uni = Clipper.Union(stadiums, undefined, FillRule.NonZero);
  const res = Clipper.Difference([toPath(plot)], uni, FillRule.NonZero);
  return res.map(fromPath);
}
// --- Method B: JSTS
const gf = new jsts.geom.GeometryFactory();
const ring2poly = (r) => gf.createPolygon(gf.createLinearRing([...r, r[0]].map(([x, y]) => new jsts.geom.Coordinate(x, y))));
function erodeJsts(plot, d) {
  let u = null;
  for (let i = 0; i < plot.length; i++) {
    const a = plot[i], b = plot[(i + 1) % plot.length];
    const ls = gf.createLineString([new jsts.geom.Coordinate(...a), new jsts.geom.Coordinate(...b)]);
    const buf = jsts.operation.buffer.BufferOp.bufferOp(ls, d[i] + 0.002, 16);
    u = u ? u.union(buf) : buf;
  }
  const res = ring2poly(plot).difference(u);
  const out = [];
  for (let k = 0; k < res.getNumGeometries(); k++) { const g = res.getGeometryN(k); if (g.getArea() > 0) out.push(g.getExteriorRing().getCoordinates().slice(0, -1).map((c) => [c.x, c.y])); }
  return out;
}
// --- Method C: polygon-clipping (float) with the stadium approximated by sampled polygons
function stadium(a, b, r, n = 16) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]); const pts = [];
  for (let k = 0; k <= n; k++) { const t = ang - Math.PI / 2 + (Math.PI * k) / n * -1 + Math.PI; pts.push([b[0] + r * Math.cos(ang + Math.PI / 2 - (Math.PI * k) / n), b[1] + r * Math.sin(ang + Math.PI / 2 - (Math.PI * k) / n)]); }
  for (let k = 0; k <= n; k++) pts.push([a[0] + r * Math.cos(ang - Math.PI / 2 - (Math.PI * k) / n), a[1] + r * Math.sin(ang - Math.PI / 2 - (Math.PI * k) / n)]);
  return pts;
}
function erodePC(plot, d) {
  const st = plot.map((a, i) => [stadium(a, plot[(i + 1) % plot.length], d[i] + 0.002)]);
  const closed = (r) => [...r, r[0]];
  const u = pc.union(...st.map((s) => [closed(s[0])]));
  const res = pc.difference([[closed(plot)]], u);
  return res.map((poly) => poly[0].slice(0, -1));
}
// --- Method D: naive half-plane intersection (what a "just offset each edge" implementation does)
function erodeHalfPlane(plot, d) {
  let region = [toPath(plot)];
  const ccw = area(plot) > 0;
  for (let i = 0; i < plot.length; i++) {
    const a = plot[i], b = plot[(i + 1) % plot.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    const nx = ccw ? -dy / L : dy / L, ny = ccw ? dx / L : -dx / L; // inward normal
    const big = 1e4;
    const o = [a[0] + nx * d[i], a[1] + ny * d[i]];
    const hp = [[o[0] - (dx / L) * big, o[1] - (dy / L) * big], [o[0] + (dx / L) * big, o[1] + (dy / L) * big], [o[0] + (dx / L) * big + nx * big, o[1] + (dy / L) * big + ny * big], [o[0] - (dx / L) * big + nx * big, o[1] - (dy / L) * big + ny * big]];
    region = Clipper.Intersect(region, [toPath(hp)], FillRule.NonZero);
  }
  return region.map(fromPath);
}

// --- shapes
const shapes = {
  rect: [[0, 0], [30, 0], [30, 20], [0, 20]],
  L: [[0, 0], [40, 0], [40, 12], [14, 12], [14, 40], [0, 40]],
  U: [[0, 0], [40, 0], [40, 30], [28, 30], [28, 10], [12, 10], [12, 30], [0, 30]],
  dumbbell: [[0, 0], [14, 0], [14, 8], [26, 8], [26, 0], [40, 0], [40, 14], [26, 14], [26, 6], [14, 6], [14, 14], [0, 14]].filter(() => true),
  thin: [[0, 0], [30, 0], [30, 5], [0, 5]],
  tiny: [[0, 0], [8, 0], [8, 8], [0, 8]],
};
function groundTruth(plot, d, N = 20000, seed = 1) {
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const xs = plot.map((p) => p[0]), ys = plot.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pts = []; for (let k = 0; k < N; k++) pts.push([x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0)]);
  return pts.map((p) => {
    if (!inPoly(p, plot)) return null;
    let m = Infinity; for (let i = 0; i < plot.length; i++) m = Math.min(m, segDist(p, plot[i], plot[(i + 1) % plot.length]) - d[i]);
    return m; // >=0 buildable
  }).map((m, k) => ({ p: pts[k], m }));
}
function score(name, fn, plot, d) {
  const t0 = performance.now(); let res; try { res = fn(plot, d); } catch (e) { return `${name}: ERROR ${e.message}`; } const ms = performance.now() - t0;
  const gt = groundTruth(plot, d); let bad = 0, n = 0;
  for (const { p, m } of gt) { if (m === null) continue; if (Math.abs(m) < 0.05) continue; n++; if (inPaths(p, res) !== (m >= 0)) bad++; }
  const a = res.reduce((s, r) => s + Math.abs(area(r)), 0);
  return `${name.padEnd(12)} parts=${String(res.length).padEnd(2)} area=${a.toFixed(2).padStart(8)} mismatch=${bad}/${n} (${(100 * bad / Math.max(n, 1)).toFixed(2)}%) ${ms.toFixed(1)}ms`;
}
for (const [nm, plot] of Object.entries(shapes)) {
  const n = plot.length; const d = plot.map((_, i) => (i % 2 === 0 ? 6 : 3)); // alternate road(6) / neighbour(3) setbacks
  console.log(`\n== ${nm} (${n} edges), setbacks alternate 6/3 m`);
  for (const [name, fn] of [['clipper2', erodeClipper], ['jsts', erodeJsts], ['polygon-clip', erodePC], ['halfplane', erodeHalfPlane]]) console.log('  ' + score(name, fn, plot, d));
}
// robustness: random star polygons, 150 each
function randStar(n, seed) { let s = seed; const r = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); const pts = []; for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n, rad = 14 + r() * 26; pts.push([50 + rad * Math.cos(a), 50 + rad * Math.sin(a)]); } return pts; }
const fails = { clipper2: 0, jsts: 0, 'polygon-clip': 0 }; const mism = { clipper2: 0, jsts: 0, 'polygon-clip': 0 }; const tm = { clipper2: 0, jsts: 0, 'polygon-clip': 0 };
for (let k = 0; k < 150; k++) {
  const plot = randStar(8 + (k % 40), 100 + k); const d = plot.map((_, i) => 2 + ((i * 7 + k) % 5));
  const gt = groundTruth(plot, d, 3000, k + 5);
  for (const [name, fn] of [['clipper2', erodeClipper], ['jsts', erodeJsts], ['polygon-clip', erodePC]]) {
    const t0 = performance.now(); let res; try { res = fn(plot, d); } catch (e) { fails[name]++; continue; } tm[name] += performance.now() - t0;
    let bad = 0; for (const { p, m } of gt) { if (m === null || Math.abs(m) < 0.05) continue; if (inPaths(p, res) !== (m >= 0)) bad++; } if (bad > 0) mism[name]++;
  }
}
console.log('\n== 150 random star polygons (8-47 vertices): exceptions / runs-with-any-mismatch / total ms');
for (const k of Object.keys(fails)) console.log(`  ${k.padEnd(12)} exceptions=${fails[k]} mismatchRuns=${mism[k]} totalMs=${tm[k].toFixed(0)}`);
