// Convert raw Overpass JSON to baked GeoJSON with height estimates and coverage metadata.
// Usage: node scripts/bake-surroundings.mjs
import fs from 'node:fs';
import { BBOX } from './bbox.mjs';

const raw = JSON.parse(fs.readFileSync('data/raw/osm-demo.json', 'utf8'));
const LEVEL_H = 3.2;
const TYPE_DEFAULT = { house: 7, detached: 7, residential: 12, apartments: 15, commercial: 15, retail: 12, office: 20, hotel: 20, industrial: 8, garage: 3.5, garages: 3.5, carport: 3, roof: 3, shed: 3, hut: 3, service: 4, yes: 12 };

const parseHeight = (s) => { if (s == null) return null; const m = String(s).replace(',', '.').match(/^\s*([0-9]+(?:\.[0-9]+)?)\s*(m|ft|')?\s*$/i); if (!m) return null; const v = parseFloat(m[1]); return /ft|'/i.test(m[2] || '') ? v * 0.3048 : v; };
const parseLevels = (s) => { const v = parseFloat(String(s ?? '').replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : null; };

function heightOf(tags) {
  const h = parseHeight(tags.height);
  if (h && h > 0) return { heightM: round(h), heightSource: 'tag' };
  const lv = parseLevels(tags['building:levels']);
  if (lv) return { heightM: round(lv * LEVEL_H + (tags['roof:levels'] ? 0 : 0)), heightSource: 'levels', levels: lv };
  const d = TYPE_DEFAULT[tags.building] ?? 12;
  return { heightM: d, heightSource: 'estimated' };
}
const round = (v) => Math.round(v * 10) / 10;
const ptKey = (p) => `${p.lon},${p.lat}`;
const coords = (g) => g.map((p) => [p.lon, p.lat]);
const closed = (g) => g.length > 3 && ptKey(g[0]) === ptKey(g[g.length - 1]);

// stitch open way fragments into closed rings
function stitch(frags) {
  const rings = []; let pool = frags.map((f) => f.slice());
  while (pool.length) {
    let cur = pool.shift();
    let progressed = true;
    while (!closed(cur) && progressed) {
      progressed = false;
      for (let i = 0; i < pool.length; i++) {
        const f = pool[i];
        if (ptKey(f[0]) === ptKey(cur[cur.length - 1])) cur = cur.concat(f.slice(1));
        else if (ptKey(f[f.length - 1]) === ptKey(cur[cur.length - 1])) cur = cur.concat(f.slice().reverse().slice(1));
        else if (ptKey(f[f.length - 1]) === ptKey(cur[0])) cur = f.concat(cur.slice(1));
        else if (ptKey(f[0]) === ptKey(cur[0])) cur = f.slice().reverse().concat(cur.slice(1));
        else continue;
        pool.splice(i, 1); progressed = true; break;
      }
    }
    if (closed(cur)) rings.push(cur);
  }
  return rings;
}
const ringArea = (r) => { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a / 2; };
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; } return c; };

const buildings = []; const roads = []; const stats = { ways: 0, relations: 0, relationsSkipped: 0, roads: 0 };
for (const e of raw.elements) {
  const t = e.tags || {};
  if (t.building && e.type === 'way' && e.geometry && closed(e.geometry)) {
    stats.ways++;
    buildings.push({ type: 'Feature', id: `way/${e.id}`, properties: { osmId: `way/${e.id}`, name: t.name || t['name:en'] || null, building: t.building, ...heightOf(t) }, geometry: { type: 'Polygon', coordinates: [coords(e.geometry)] } });
  } else if (t.building && e.type === 'relation' && e.members) {
    const outers = stitch(e.members.filter((m) => m.role === 'outer' && m.geometry).map((m) => m.geometry));
    const inners = stitch(e.members.filter((m) => m.role === 'inner' && m.geometry).map((m) => m.geometry));
    if (!outers.length) { stats.relationsSkipped++; continue; }
    stats.relations++;
    const polys = outers.map((o) => ({ outer: coords(o), holes: [] }));
    for (const i of inners) { const c = coords(i); const host = polys.find((p) => inRing(c[0], p.outer)); if (host) host.holes.push(c); }
    const geom = polys.length === 1 ? { type: 'Polygon', coordinates: [polys[0].outer, ...polys[0].holes] } : { type: 'MultiPolygon', coordinates: polys.map((p) => [p.outer, ...p.holes]) };
    buildings.push({ type: 'Feature', id: `relation/${e.id}`, properties: { osmId: `relation/${e.id}`, name: t.name || t['name:en'] || null, building: t.building, ...heightOf(t) }, geometry: geom });
  } else if (t.highway && e.type === 'way' && e.geometry) {
    const hw = t.highway;
    if (['footway', 'steps', 'path', 'cycleway', 'corridor', 'pedestrian', 'proposed', 'construction'].includes(hw) && !t.width) continue;
    const lanes = parseLevels(t.lanes); const w = parseHeight(t.width);
    const CLASS_W = { motorway: 20, trunk: 16, primary: 14, secondary: 12, tertiary: 9, unclassified: 7, residential: 6, living_street: 5, service: 4, motorway_link: 8, primary_link: 8, secondary_link: 7, tertiary_link: 6 };
    let widthM, widthSource;
    if (w) { widthM = w; widthSource = 'tag'; } else if (lanes) { widthM = lanes * 3.2; widthSource = 'lanes'; } else { widthM = CLASS_W[hw] ?? 5; widthSource = 'class-default'; }
    stats.roads++;
    roads.push({ type: 'Feature', id: `way/${e.id}`, properties: { osmId: `way/${e.id}`, name: t.name || t['name:en'] || null, highway: hw, oneway: t.oneway === 'yes', widthM: round(widthM), widthSource }, geometry: { type: 'LineString', coordinates: coords(e.geometry) } });
  }
}
const src = (k) => buildings.filter((b) => b.properties.heightSource === k).length;
const meta = {
  area: 'Asoke to Thonglor / Ekkamai, Sukhumvit, Bangkok (detailed coverage strip)',
  bbox: BBOX, bboxLonLat: [BBOX.west, BBOX.south, BBOX.east, BBOX.north],
  osmSnapshot: raw.osm3s?.timestamp_osm_base ?? null,
  source: 'OpenStreetMap via Overpass API',
  attribution: '© OpenStreetMap contributors (ODbL 1.0)',
  licenceUrl: 'https://www.openstreetmap.org/copyright',
  counts: { buildings: buildings.length, ...stats, heightFromTag: src('tag'), heightFromLevels: src('levels'), heightEstimated: src('estimated'), roads: roads.length },
  heightRules: { levelHeightM: LEVEL_H, typeDefaults: TYPE_DEFAULT, note: 'heightSource=estimated means no height or levels tag exists; the value is a type default, not a measurement.' },
  roadWidthRules: { note: 'OSM has no right-of-way. widthM is a drawing width only (tag, else lanes x 3.2 m, else class default). Never use it as legal ROW.' },
  zoning: 'NOT VERIFIED. Annex-map reading only; see docs/ZONING_VERIFICATION_ATTEMPT.md.',
};
fs.mkdirSync('public/data', { recursive: true });
fs.writeFileSync('public/data/demo.buildings.geojson', JSON.stringify({ type: 'FeatureCollection', features: buildings }));
fs.writeFileSync('public/data/demo.roads.geojson', JSON.stringify({ type: 'FeatureCollection', features: roads }));
fs.writeFileSync('public/data/demo.meta.json', JSON.stringify(meta, null, 2));
console.log(JSON.stringify(meta.counts), fs.statSync('public/data/demo.buildings.geojson').size, 'bytes buildings');
