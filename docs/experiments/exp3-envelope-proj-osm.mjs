import { Clipper, FillRule, Point64 } from 'clipper2-js';
import proj4 from 'proj4';
import fs from 'fs';
// 1) projection: WGS84 -> UTM 47N (EPSG:32647), round trip + area vs ellipsoidal area on a 30x20 m plot
proj4.defs('EPSG:32647', '+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs');
const ll = [100.5602, 13.7378];
const [x0, y0] = proj4('EPSG:4326', 'EPSG:32647', ll);
const back = proj4('EPSG:32647', 'EPSG:4326', [x0 + 30, y0 + 20]);
console.log('UTM', x0.toFixed(2), y0.toFixed(2), 'roundtrip deg', back.map(v => v.toFixed(7)));
// UTM scale factor at Bangkok (lon 100.56 vs central meridian 99E): k
const k = 0.9996 * (1 + (Math.pow((100.5602 - 99) * Math.PI / 180 * Math.cos(13.7378 * Math.PI / 180), 2)) / 2);
console.log('UTM scale factor k ~', k.toFixed(6), '=> area error ~', ((k * k - 1) * 100).toFixed(4) + '% (use a local tangent/Transverse Mercator at the plot instead)');
proj4.defs('LOCAL', `+proj=tmerc +lat_0=${ll[1]} +lon_0=${ll[0]} +k=1 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs`);
const a = proj4('EPSG:4326', 'LOCAL', [100.5602, 13.7378]), b = proj4('EPSG:4326', 'LOCAL', [100.5605, 13.7381]);
console.log('LOCAL tmerc origin', a.map(v => v.toFixed(4)), 'offset pt', b.map(v => v.toFixed(2)), 'dist', Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(2), 'm (haversine ref', (() => { const R = 6371008.8, d = Math.PI / 180, p1 = 13.7378 * d, p2 = 13.7381 * d, dl = 0.0003 * d; const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return (2 * R * Math.asin(Math.sqrt(h))).toFixed(2) })(), ')');

// 2) height envelope slicing: plot 40x30, road along y=0 (ROW 12 m, opposite boundary at y=-12 - setback region starts y>=2 front setback)
const S = 1000, P = (pts) => pts.map(([x, y]) => new Point64(Math.round(x * S), Math.round(y * S)));
const area = (paths) => paths.reduce((s, p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q.x * r.y - r.x * q.y; } return s + a / 2 / S / S; }, 0);
const buildable = [P([[3, 2], [37, 2], [37, 27], [3, 27]])];
const floorH = 3.2, floors = 40; let totalGFA = 0, prev = Infinity; const rows = [];
for (let f = 1; f <= floors; f++) {
  const top = f * floorH; // top of floor f
  // allowed: 2*d(p) >= top, d = y + 12 (distance to opposite road boundary at y=-12)  => y >= top/2 - 12
  const yMin = top / 2 - 12;
  const half = [P([[-100, yMin], [200, yMin], [200, 500], [-100, 500]])];
  const reg = Clipper.Intersect(buildable, half, FillRule.NonZero);
  const A = Math.abs(area(reg)); if (A < 1) { rows.push(`floor ${f} top ${top.toFixed(1)} m: no buildable area -> stop`); break; }
  totalGFA += A; if (f <= 3 || f % 8 === 0) rows.push(`floor ${f} top ${top.toFixed(1)} m: yMin ${yMin.toFixed(2)} area ${A.toFixed(1)} m2`); prev = A;
}
console.log(rows.join('\n')); console.log('total GFA', totalGFA.toFixed(1), 'plot area', 40 * 30, 'FAR', (totalGFA / 1200).toFixed(2));

// 3) OSM sample -> footprint count after projection and polygon validity / area sanity
const j = JSON.parse(fs.readFileSync('osm_sample.json', 'utf8'));
let n = 0, open = 0, areas = [];
for (const e of j.elements) { if (!e.tags?.building || !e.geometry) continue; const g = e.geometry; if (g[0].lat !== g.at(-1).lat || g[0].lon !== g.at(-1).lon) { open++; continue; } const pts = g.slice(0, -1).map(p => proj4('EPSG:4326', 'LOCAL', [p.lon, p.lat])); let a = 0; for (let i = 0; i < pts.length; i++) { const q = pts[i], r = pts[(i + 1) % pts.length]; a += q[0] * r[1] - r[0] * q[1]; } areas.push(Math.abs(a / 2)); n++; }
areas.sort((a, b) => a - b); console.log('closed footprints', n, 'unclosed', open, 'median m2', areas[areas.length >> 1].toFixed(0), 'p95', areas[Math.floor(areas.length * .95)].toFixed(0), 'max', areas.at(-1).toFixed(0));
console.log('relations (multipolygons) are not in this query: way-only; need rel handling for courtyards');
