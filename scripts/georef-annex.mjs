import fs from 'node:fs'; import proj4 from 'proj4';
proj4.defs('EPSG:32647','+proj=utm +zone=47 +datum=WGS84 +units=m +no_defs');
// page pixel (scale-2 render) -> UTM, from tick fits
export const px2utm=(x,y)=>[645000+(x-455)/74.7*1000, 1540000-(y-887.5)/75.04*1000];
export const utm2ll=(e,n)=>proj4('EPSG:32647','EPSG:4326',[e,n]);
export const ll2utm=(lon,lat)=>proj4('EPSG:4326','EPSG:32647',[lon,lat]);
export const ll2px=(lon,lat)=>{const [e,n]=ll2utm(lon,lat);return [455+(e-645000)/1000*74.7, 887.5+(1540000-n)/1000*75.04]};
if (process.argv[1].endsWith('georef-annex.mjs')) {
 const roads=JSON.parse(fs.readFileSync('public/data/asoke.roads.geojson','utf8'));
 const segs=(name)=>roads.features.filter(f=>f.properties.name===name).flatMap(f=>{const c=f.geometry.coordinates;return c.slice(1).map((p,i)=>[c[i],p]);});
 const names=[...new Set(roads.features.map(f=>f.properties.name))].filter(n=>n&&/^ซอยสุขุมวิท 21|^ถนนสุขุมวิท$|^ถนนอโศกมนตรี$|^ซอยสุขุมวิท 19$/.test(n));
 console.log(names);
 const inter=(a,b)=>{const[[x1,y1],[x2,y2]]=a,[[x3,y3],[x4,y4]]=b;const d=(x1-x2)*(y3-y4)-(y1-y2)*(x3-x4);if(!d)return null;const t=((x1-x3)*(y3-y4)-(y1-y3)*(x3-x4))/d,u=-((x1-x2)*(y1-y3)-(y1-y2)*(x1-x3))/d;return t>=0&&t<=1&&u>=0&&u<=1?[x1+t*(x2-x1),y1+t*(y2-y1)]:null};
 for(const n of names.filter(n=>n!=='ถนนสุขุมวิท')){for(const a of segs('ถนนสุขุมวิท'))for(const b of segs(n)){const p=inter(a,b);if(p)console.log(n,p,ll2px(...p).map(v=>Math.round(v)));}}
 const [e,n]=px2utm(2234,2466);console.log('eye junction ll',utm2ll(e,n));
}
