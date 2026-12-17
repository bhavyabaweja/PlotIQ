// Reproduces decision D-26: run the ORIGINAL Clipper2-js method on the stored failing plots and print how far
// points of the "buildable" region sit inside the forbidden strip. clipper2-js is no longer a dependency:
//   npm i --no-save clipper2-js --legacy-peer-deps && node scripts/repro-clipper2.mjs
import fs from 'node:fs';
import { Clipper, ClipperOffset, EndType, FillRule, JoinType, Point64 } from 'clipper2-js';
const { cases } = JSON.parse(fs.readFileSync(new URL('../tests/golden/clipper2-failing-cases.json', import.meta.url)));
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy); };
for (const c of cases) {
  const n = c.ring.length, strokes = [];
  c.ring.forEach((a, i) => { if (!(c.distM[i] > 0)) return; const b = c.ring[(i + 1) % n]; const co = new ClipperOffset(2, 1); co.addPath([new Point64(Math.round(a[0] * 1000), Math.round(a[1] * 1000)), new Point64(Math.round(b[0] * 1000), Math.round(b[1] * 1000))], JoinType.Round, EndType.Round); const out = []; co.execute((c.distM[i] + 0.002) * 2000, out); strokes.push(...out); });
  const plot = [c.ring.map(([x, y]) => new Point64(Math.round(x * 1000), Math.round(y * 1000)))];
  const reg = Clipper.Difference(plot, Clipper.Union(strokes, [], FillRule.NonZero), FillRule.NonZero);
  let worst = 0;
  for (const path of reg) { const r = path.map((q) => [q.x / 1000, q.y / 1000]); c.ring.forEach((a, j) => { if (c.distM[j] === 0) return; for (let i = 0; i < r.length; i++) for (let t = 0; t <= 4; t++) { const p = [r[i][0] + (r[(i + 1) % r.length][0] - r[i][0]) * t / 4, r[i][1] + (r[(i + 1) % r.length][1] - r[i][1]) * t / 4]; worst = Math.max(worst, c.distM[j] - segDist(p, a, c.ring[(j + 1) % n])); } }); }
  console.log(`${c.id}: worst shortfall ${(worst * 1000).toFixed(1)} mm`);
}
