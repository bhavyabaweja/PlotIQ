const UA = 'plot-feasibility-experiment/0.1 (research prototype)';
const endpoints = ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const bbox = process.argv[2] || '13.7340,100.5560,13.7420,100.5660'; // Asoke/Sukhumvit area ~ 0.9km x 1km
const q = `[out:json][timeout:40];(way["building"](${bbox});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|living_street|pedestrian)$"](${bbox}););out tags geom;`;
for (const ep of endpoints) {
  const t0 = Date.now();
  try {
    const r = await fetch(ep, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(60000) });
    const txt = await r.text();
    console.log(ep, r.status, txt.length, 'bytes', Date.now() - t0, 'ms');
    if (!r.ok) { console.log(txt.slice(0, 200)); continue; }
    const j = JSON.parse(txt);
    const b = j.elements.filter(e => e.tags?.building), h = j.elements.filter(e => e.tags?.highway);
    const withH = b.filter(e => e.tags.height), withL = b.filter(e => e.tags['building:levels']), anyH = b.filter(e => e.tags.height || e.tags['building:levels']);
    console.log({ buildings: b.length, roads: h.length, withHeight: withH.length, withLevels: withL.length, withEither: anyH.length, pct: (100 * anyH.length / Math.max(1, b.length)).toFixed(1) + '%' });
    console.log('building types', Object.entries(b.reduce((m, e) => (m[e.tags.building] = (m[e.tags.building] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).slice(0, 8));
    console.log('roads with width tag', h.filter(e => e.tags.width).length, 'with lanes', h.filter(e => e.tags.lanes).length, 'named', h.filter(e => e.tags.name || e.tags['name:en']).length);
    console.log('sample heights', anyH.slice(0, 6).map(e => [e.tags.name, e.tags.height, e.tags['building:levels']]));
    console.log('largest buildings by bbox', b.map(e => ({ id: e.id, n: e.geometry?.length })).sort((a, b) => b.n - a.n).slice(0, 3));
    const fs = await import('fs'); fs.writeFileSync('osm_sample.json', txt);
    break;
  } catch (e) { console.log(ep, 'ERR', e.message, Date.now() - t0, 'ms'); }
}
