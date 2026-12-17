import fs from 'node:fs'; import { ll2px } from './georef-annex.mjs';
// Usage: node scripts/annex-roads-px.mjs roads_px.json  (needs network; writes main roads as annex-sheet pixel polylines)
const out=process.argv[2];
const q='[out:json][timeout:90];(way["highway"~"motorway|trunk|primary|secondary|tertiary"](13.715,100.535,13.790,100.610););out tags geom;';
let j; for (let t=0;t<5&&!j;t++){ if(t) await new Promise(r=>setTimeout(r,8000)); for (const ep of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']) { try { const r=await fetch(ep,{method:'POST',headers:{'User-Agent':'plotiq-zoning-check/0.1','Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(q),signal:AbortSignal.timeout(100000)}); if(r.ok){j=await r.json();break;} console.log(ep,r.status);}catch(e){console.log(ep,e.message);} } }
const lines=j.elements.map(e=>({n:e.tags?.name||'',h:e.tags.highway,p:e.geometry.map(g=>ll2px(g.lon,g.lat))}));
fs.writeFileSync(out,JSON.stringify(lines)); console.log(lines.length,'ways');
