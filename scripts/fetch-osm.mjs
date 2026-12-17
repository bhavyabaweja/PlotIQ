// Fetch raw OSM data (buildings incl. multipolygon relations, roads) for the demo bbox from Overpass.
// Usage: node scripts/fetch-osm.mjs   -> data/raw/osm-asoke.json
import fs from 'node:fs';
import { BBOX } from './bbox.mjs';
const UA = 'bangkok-massing-demo/0.1 (plot feasibility research prototype)';
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const b = `${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east}`;
const q = `[out:json][timeout:60];(way["building"](${b});relation["building"](${b});way["highway"](${b}););out tags geom;`;
let ok = false;
for (let attempt = 0; attempt < 4 && !ok; attempt++) {
  for (const ep of ENDPOINTS) {
    try {
      const r = await fetch(ep, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(90000) });
      if (!r.ok) { console.log(ep, r.status); continue; }
      const j = await r.json();
      fs.mkdirSync('data/raw', { recursive: true });
      fs.writeFileSync('data/raw/osm-asoke.json', JSON.stringify(j));
      console.log('saved', j.elements.length, 'elements; osm3s:', j.osm3s?.timestamp_osm_base);
      ok = true; break;
    } catch (e) { console.log(ep, 'ERR', e.message); }
  }
}
if (!ok) process.exit(1);
