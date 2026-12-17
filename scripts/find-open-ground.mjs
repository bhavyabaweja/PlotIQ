// Usage: node scripts/find-open-ground.mjs <lon> <lat> <halfSizeM>
// Find open ground (no building, not on/near a road) in the baked demo data, in the local metre frame.
import fs from 'node:fs';
import proj4 from 'proj4';
const O = [100.561, 13.738];
const conv = proj4('EPSG:4326', `+proj=tmerc +lat_0=${O[1]} +lon_0=${O[0]} +k=1 +datum=WGS84 +units=m +no_defs`);
const B = JSON.parse(fs.readFileSync('public/data/demo.buildings.geojson', 'utf8')).features;
const R = JSON.parse(fs.readFileSync('public/data/demo.roads.geojson', 'utf8')).features;
const loc = (c) => conv.forward(c);
const rings = B.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.coordinates.map((p) => p[0]))).map((r) => r.map(loc));
const lines = R.map((f) => ({ pts: f.geometry.coordinates.map(loc), w: f.properties.widthM }));
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
const bb = rings.map((r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))]);
const free = (p) => {
  for (let i = 0; i < rings.length; i++) { const b = bb[i]; if (p[0] < b[0] - 2 || p[0] > b[2] + 2 || p[1] < b[1] - 2 || p[1] > b[3] + 2) continue; if (inRing(p, rings[i])) return false; const r = rings[i]; for (let k = 0; k < r.length - 1; k++) if (segD(p, r[k], r[k + 1]) < 2) return false; }
  for (const l of lines) for (let k = 0; k < l.pts.length - 1; k++) if (segD(p, l.pts[k], l.pts[k + 1]) < l.w / 2 + 2) return false;
  return true;
};
const [clon, clat, half] = process.argv.slice(2).map(Number);
const [cx, cy] = Number.isFinite(clon) ? conv.forward([clon, clat]) : [0, 0];
const H = half || 400;
const S = 2, x0 = Math.round(cx - H), x1 = Math.round(cx + H), y0 = Math.round(cy - H), y1 = Math.round(cy + H), nx = (x1 - x0) / S, ny = (y1 - y0) / S;
const g = []; for (let j = 0; j < ny; j++) { const row = []; for (let i = 0; i < nx; i++) row.push(free([x0 + i * S, y0 + j * S])); g.push(row); }
// largest all-free axis-aligned rectangles via histogram, greedy non-overlapping
const taken = g.map((r) => r.map(() => false));
const found = [];
for (let n = 0; n < 8; n++) {
  const h = new Array(nx).fill(0); let best = { a: 0 };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) h[i] = g[j][i] && !taken[j][i] ? h[i] + 1 : 0;
    const st = [];
    for (let i = 0; i <= nx; i++) { const cur = i === nx ? 0 : h[i]; let start = i; while (st.length && st[st.length - 1][1] >= cur) { const [s, hh] = st.pop(); const a = hh * (i - s); if (a > best.a) best = { a, i0: s, i1: i, j0: j - hh + 1, j1: j + 1 }; start = s; } st.push([start, cur]); }
  }
  if (best.a < 100) break;
  for (let j = best.j0; j < best.j1; j++) for (let i = best.i0; i < best.i1; i++) taken[j][i] = true;
  found.push({ x: [x0 + best.i0 * S, x0 + best.i1 * S], y: [y0 + best.j0 * S, y0 + best.j1 * S], m2: best.a * S * S });
}
console.log(JSON.stringify(found));
