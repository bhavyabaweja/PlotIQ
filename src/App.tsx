import { useEffect, useMemo, useState } from 'react';
import MapView, { type MapApi } from './map/MapView';
import type { PlotRing, SurroundingsMeta } from './map/types';
import { asokeFrame } from './engine/geo/crs';
import { area, perimeter, validatePlot, openRing } from './engine/geo/polygon';
import { overlappingFootprints, type Footprint } from './engine/geo/overlap';
import { SAMPLE_PLOTS } from './samples';
import './App.css';

const frame = asokeFrame();

export default function App() {
  const [meta, setMeta] = useState<SurroundingsMeta | null>(null);
  const [api, setApi] = useState<MapApi | null>(null);
  const [ring, setRing] = useState<PlotRing | null>(null);
  const [status, setStatus] = useState<{ basemapOk: boolean; dataOk: boolean } | null>(null);

  const [footprints, setFootprints] = useState<Footprint[]>([]);
  useEffect(() => { fetch('/data/asoke.meta.json').then((r) => r.json()).then(setMeta); }, []);
  useEffect(() => {
    fetch('/data/asoke.buildings.geojson').then((r) => r.json()).then((fc) => {
      const fps: Footprint[] = fc.features.map((f: { properties: { osmId: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }) => {
        const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]));
        return { id: f.properties.osmId, rings: polys.map((p) => openRing(p[0].map((c) => frame.toLocal([c[0], c[1]])))) };
      });
      setFootprints(fps);
    });
  }, []);

  const stats = useMemo(() => {
    if (!ring) return null;
    const local = openRing(ring.map((p) => frame.toLocal(p)));
    const v = validatePlot(local);
    const edges = local.map((p, i) => { const q = local[(i + 1) % local.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
    const [w, s, e, n] = meta?.bboxLonLat ?? [0, 0, 0, 0];
    const c = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]);
    const inside = c[0] >= w && c[0] <= e && c[1] >= s && c[1] <= n;
    return { v, area: area(local), perim: perimeter(local), edges, n: local.length, inside };
  }, [ring, meta]);

  const overlaps = useMemo(() => {
    if (!ring || !stats?.v.ok) return [];
    return overlappingFootprints(openRing(ring.map((p) => frame.toLocal(p))), footprints);
  }, [ring, stats, footprints]);
  useEffect(() => { api?.hideBuildings(overlaps.map((o) => o.id)); }, [api, overlaps]);

  return (
    <div className="app">
      <aside className="panel">
        <h1>Bangkok plot feasibility <span className="tag">M1 map spike</span></h1>
        <div className="banner warn"><b>Zoning not verified.</b> This demo assumes zone ย.9 for rule work later. No authoritative zoning layer has been checked for this area.</div>

        <h2>Plot</h2>
        <div className="row">
          <button data-testid="draw" onClick={() => api?.startDrawing()} disabled={!api}>Draw plot</button>
          <button data-testid="clear" onClick={() => api?.clearPlot()} disabled={!api}>Clear</button>
        </div>
        <p className="hint">Click to add corners, click the first corner (or double-click) to finish. Then drag corners to move them, click an orange midpoint to add a corner, and right-click a corner to delete it.</p>
        <div className="row wrap">
          {SAMPLE_PLOTS.map((s) => <button key={s.id} data-testid={`sample-${s.id}`} className="ghost" onClick={() => api?.setPlot(s.ring.map((p) => frame.toLonLat(p)))} disabled={!api}>{s.label}</button>)}
        </div>

        {stats ? (
          <div className="stats" data-testid="stats">
            <div><span>Area</span><b data-testid="area">{stats.v.ok || !stats.v.issues.includes('self-intersecting') ? `${stats.area.toFixed(1)} m²` : 'not defined'}</b></div>
            <div><span>Perimeter</span><b>{stats.perim.toFixed(1)} m</b></div>
            <div><span>Corners</span><b>{stats.n}</b></div>
            <div><span>Validity</span><b data-testid="validity" className={stats.v.ok ? 'ok' : 'bad'}>{stats.v.ok ? 'valid' : stats.v.issues.join(', ')}</b></div>
            {overlaps.length > 0 && <div className="note" data-testid="overlap">{overlaps.length} existing building{overlaps.length > 1 ? 's' : ''} overlap the plot ({overlaps.reduce((a, o) => a + o.overlapM2, 0).toFixed(0)} m²). They are hidden on the map, as if the plot were cleared.</div>}
            {!stats.inside && <div className="note">Plot centre is outside the surroundings coverage box, so no neighbouring buildings are shown here.</div>}
            <details><summary>Edge lengths</summary>{stats.edges.map((l, i) => <div key={i} className="edge"><span>Edge {i + 1}</span><b>{l.toFixed(2)} m</b></div>)}</details>
          </div>
        ) : <p className="muted">No plot yet.</p>}

        <h2>View</h2>
        <div className="row wrap">
          <button className="ghost" data-testid="view3d" onClick={() => api?.setView('3d')}>3D</button>
          <button className="ghost" data-testid="view2d" onClick={() => api?.setView('2d')}>Top</button>
          <button className="ghost" onClick={() => api?.rotate(-30)}>⟲ 30°</button>
          <button className="ghost" onClick={() => api?.rotate(30)}>⟳ 30°</button>
        </div>
        <p className="hint">Right-drag or Ctrl-drag to tilt and rotate. Scroll to zoom.</p>

        <h2>Surroundings</h2>
        {meta && (
          <div className="legend" data-testid="legend">
            <div><i style={{ background: '#8fa4c0' }} /> Height from OSM <code>height</code> tag ({meta.counts.heightFromTag})</div>
            <div><i style={{ background: '#a9b9cf' }} /> Height from storeys × 3.2 m ({meta.counts.heightFromLevels})</div>
            <div><i style={{ background: '#d9c9a8' }} /> <b>Estimated</b> from building type, not measured ({meta.counts.heightEstimated})</div>
            <div><i className="dash" /> Edge of the pre-baked data coverage</div>
            <p className="hint">{meta.counts.buildings} buildings, {meta.counts.roads} roads. OSM snapshot {meta.osmSnapshot?.slice(0, 10)}. Road widths are drawing widths only, not legal right-of-way. Outside the dashed box the map shows no buildings.</p>
          </div>
        )}
        {status && !status.basemapOk && <div className="banner warn">Basemap tiles could not be loaded; showing data on a plain background.</div>}
      </aside>
      <main>
        <MapView meta={meta} onPlotChange={setRing} onReady={setApi} onStatus={setStatus} />
        <div className="attrib-note">{meta?.attribution}</div>
      </main>
    </div>
  );
}
