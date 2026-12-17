import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import MapView, { type MapApi } from './map/MapView';
import type { PlotRing, SurroundingsMeta } from './map/types';
import { asokeFrame, type Pt } from './engine/geo/crs';
import { openRing, perimeter, toCCW, validatePlot } from './engine/geo/polygon';
import { overlappingFootprints, type Footprint } from './engine/geo/overlap';
import type { BuildingType, EdgeSpec, Facts, ZoneState } from './engine/model/types';
import { designFC, edgeMid, edgesFC, emptyFC, envelopeFC, ringsFC } from './map/layerData';
import { carryEdges, defaultEdges } from './state/plotState';
import { useEngine } from './state/engine';
import { SAMPLE_PLOTS } from './samples';
import { EdgeTable, FactsBox, PlotStats, Seg, TYPES, ZoneBox, type PlotInput } from './ui/Inputs';
import { Results } from './ui/Results';
import './App.css';

const frame = asokeFrame();
const ISSUE_TEXT: Record<string, string> = {
  'too-few-vertices': 'A plot needs at least 3 corners.', 'self-intersecting': 'The boundary crosses itself. Move a corner so the sides do not cross.',
  'zero-area': 'The plot has no area.', 'too-small': 'The plot is under 100 m², too small for this tool.', 'too-large': 'The plot is over 100,000 m², too large for this tool.',
};
type Vis = { edges: boolean; strips: boolean; buildable: boolean; envelope: boolean; lane: boolean; design: boolean; surroundings: boolean };
const LAYER_DEFS: { id: keyof Vis; label: string; swatch: string; hint: string }[] = [
  { id: 'edges', label: 'Plot sides', swatch: '#d97706', hint: 'Orange = road side, grey = neighbour' },
  { id: 'strips', label: 'Setbacks', swatch: '#dc2626', hint: 'Ground you cannot build on: road and neighbour setbacks, open space around buildings' },
  { id: 'buildable', label: 'Buildable ground', swatch: '#16a34a', hint: 'What is left of the plot after the setbacks' },
  { id: 'envelope', label: 'Height envelope', swatch: '#6366f1', hint: 'The 2:1 height limit from the road, cut to the buildable ground' },
  { id: 'lane', label: 'Fire lane', swatch: '#f59e0b', hint: '6 m band around a high-rise building' },
  { id: 'design', label: 'Selected design', swatch: '#0f766e', hint: 'Floor by floor' },
  { id: 'surroundings', label: 'Surroundings', swatch: '#8fa4c0', hint: 'OpenStreetMap buildings and roads' },
];

export default function App() {
  const [meta, setMeta] = useState<SurroundingsMeta | null>(null);
  const [api, setApi] = useState<MapApi | null>(null);
  const [status, setStatus] = useState<{ basemapOk: boolean; dataOk: boolean } | null>(null);
  const [footprints, setFootprints] = useState<Footprint[]>([]);
  const [plot, setPlot] = useState<PlotInput | null>(null);
  const fresh = useRef(true);
  const [type, setType] = useState<BuildingType>('condo');
  const [zone, setZone] = useState<ZoneState>({ id: 'ya9', confirmation: 'unconfirmed' });
  const [facts, setFacts] = useState<Facts>({});
  const [selId, setSelId] = useState<string | null>(null);
  const [vis, setVis] = useState<Vis>({ edges: true, strips: true, buildable: true, envelope: true, lane: true, design: true, surroundings: true });
  const [layersOpen, setLayersOpen] = useState(true);
  const engine = useEngine();

  useEffect(() => { fetch('/data/asoke.meta.json').then((r) => r.json()).then(setMeta); }, []);
  useEffect(() => {
    fetch('/data/asoke.buildings.geojson').then((r) => r.json()).then((fc) => {
      setFootprints(fc.features.map((f: { properties: { osmId: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }) => {
        const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates as number[][][]] : (f.geometry.coordinates as number[][][][]);
        return { id: f.properties.osmId, rings: polys.map((p) => openRing(p[0].map((c) => frame.toLocal([c[0], c[1]])))) } as Footprint;
      }));
    });
  }, []);

  const onPlotChange = useCallback((ll: PlotRing | null) => {
    if (!ll) { setPlot(null); fresh.current = true; return; }
    const ring: Pt[] = toCCW(openRing(ll.map((p) => frame.toLocal(p))));
    setPlot((prev) => {
      const isFresh = fresh.current || !prev; fresh.current = false;
      return { ring, edges: isFresh ? defaultEdges(ring) : carryEdges(prev!.ring, prev!.edges, ring) };
    });
  }, []);
  const setEdges = useCallback((edges: EdgeSpec[]) => setPlot((p) => (p ? { ...p, edges } : p)), []);

  const valid = useMemo(() => (plot ? validatePlot(plot.ring) : null), [plot]);
  const edgeIssues = useMemo(() => (plot ? plot.edges.flatMap((e, i) => (e.role === 'road' && !(e.rowM && e.rowM > 0) ? [`Enter the right-of-way for side ${i + 1}.`] : [])) : []), [plot]);
  const ready = !!plot && !!valid?.ok && edgeIssues.length === 0;
  const validity = valid && !valid.ok ? valid.issues.map((i) => ISSUE_TEXT[i] ?? i).join(' ') : null;

  // live recalculation: every change sends a request; only the newest answer is applied
  const { run } = engine;
  useEffect(() => { run(ready ? { ring: plot!.ring, edges: plot!.edges, type, zone, facts } : null); }, [run, ready, plot, type, zone, facts]);

  const res = engine.result && engine.result.ok ? engine.result : null;
  const outcome = res?.outcome ?? null;
  const sel = outcome?.designs.find((d) => d.design.id === selId) ?? outcome?.designs[0] ?? null;
  const space = res ? res.spaces[sel?.metrics.regime ?? 'L'] : null;

  // map: plot sides and labels update immediately; computed layers when the worker answers
  const labelFor = useCallback((i: number) => { const e = plot?.edges[i]; return `Side ${i + 1}${e?.role === 'road' ? ` · road, ROW ${e.rowM ?? '?'} m` : ' · neighbour'}`; }, [plot]);
  useEffect(() => {
    if (!api) return;
    if (!plot) { api.setData('edges', emptyFC()); api.setEdgeLabels([]); return; }
    api.setData('edges', edgesFC(plot.ring, plot.edges));
    api.setEdgeLabels(plot.ring.map((_, i) => {
      const e = plot.edges[i];
      return { at: edgeMid(plot.ring, i), role: e.role, text: e.role === 'road' ? `${i + 1} · Road ${e.rowM ?? '?'} m` : `${i + 1}`,
        onClick: () => setEdges(plot.edges.map((x, k) => (k === i ? (x.role === 'road' ? { role: 'neighbour' } : { role: 'road', rowM: 12 }) : x))) };
    }));
  }, [api, plot, setEdges]);
  useEffect(() => {
    if (!api) return;
    api.setData('strips', space ? ringsFC(space.setbackStrips) : emptyFC());
    api.setData('buildable', space ? ringsFC(space.buildable) : emptyFC());
    api.setData('envelope', space ? envelopeFC(space) : emptyFC());
    api.setData('lane', res && sel ? ringsFC(res.lanes[sel.design.id] ?? []) : emptyFC());
    api.setData('design', sel ? designFC(sel.design.buildings.flatMap((b) => b.floors), ['#0f766e', '#14948a']) : emptyFC());
  }, [api, space, res, sel]);
  useEffect(() => { if (api) for (const l of LAYER_DEFS) api.setVisible(l.id, vis[l.id]); }, [api, vis]);

  const overlaps = useMemo(() => (plot && valid?.ok ? overlappingFootprints(plot.ring, footprints) : []), [plot, valid, footprints]);
  useEffect(() => { api?.hideBuildings(overlaps.map((o) => o.id)); }, [api, overlaps]);

  const siteM2 = res ? res.plot.a2 / 2e6 : 0;
  const startFresh = (fn: () => void) => { fresh.current = true; setSelId(null); fn(); };

  return (
    <div className="app">
      <header className="top">
        <h1>Bangkok plot feasibility <span>zone ย.9 · massing concepts</span></h1>
        <div className="top-status" data-testid="calc-status" aria-live="polite">
          {engine.pending ? <span className="busy">Recalculating…</span> : engine.error ? <span className="bad">Calculation error: {engine.error}</span> : engine.ms !== null ? <span>Calculated in {engine.ms} ms</span> : <span>Ready</span>}
        </div>
      </header>

      <aside className="left">
        <ZoneBox zone={zone} onChange={setZone} />

        <section>
          <h2>Plot</h2>
          <div className="row">
            <button className="primary" data-testid="draw" onClick={() => startFresh(() => api?.startDrawing())} disabled={!api}>Draw plot</button>
            <button data-testid="clear" onClick={() => startFresh(() => api?.clearPlot())} disabled={!api}>Clear</button>
          </div>
          <p className="muted small">Click to place corners; click the first corner to close. Then drag corners, click an orange midpoint to add one, right-click a corner to delete it.</p>
          <div className="row wrap"><span className="muted small">Samples:</span>
            {SAMPLE_PLOTS.map((s) => <button key={s.id} data-testid={`sample-${s.id}`} onClick={() => startFresh(() => api?.setPlot(s.ring.map((p) => frame.toLonLat(p))))} disabled={!api}>{s.label}</button>)}
          </div>
          {plot ? <PlotStats areaM2={valid && valid.issues.every((i) => i !== 'self-intersecting' && i !== 'too-few-vertices') ? valid.areaM2 : null} perimM={valid?.ok ? perimeter(plot.ring) : null} corners={plot.ring.length} validity={validity} overlaps={overlaps.length} /> : <p className="muted">No plot yet. Draw one or choose a sample.</p>}
        </section>

        {plot && valid?.ok && (
          <section>
            <h2>Sides and roads</h2>
            <p className="muted small">Mark each side that faces a public road and enter its right-of-way (ROW, the full road width). The map's road widths are not legal widths. You can also click a number on the map.</p>
            <EdgeTable plot={plot} onChange={setEdges} issues={edgeIssues} />
          </section>
        )}

        <section>
          <h2>Building type</h2>
          <Seg<BuildingType> value={type} options={TYPES} onChange={setType} testid="type" />
          <FactsBox facts={facts} type={type} onChange={setFacts} />
        </section>
      </aside>

      <main className="stage">
        <MapView meta={meta} onPlotChange={onPlotChange} onReady={setApi} onStatus={setStatus} />
        {!plot && <div className="empty-hint">Draw a plot on the map, or choose a sample on the left.</div>}
        {engine.pending && <div className="map-chip" data-testid="map-busy">Updating…</div>}
        <div className="layers" data-testid="layers">
          <button className="layers-head" onClick={() => setLayersOpen((o) => !o)} aria-expanded={layersOpen}>Layers <span>{layersOpen ? '–' : '+'}</span></button>
          {layersOpen && <>
            {LAYER_DEFS.map((l) => (
              <label key={l.id} title={l.hint} className={l.id === 'lane' && !(res && sel && (res.lanes[sel.design.id]?.length ?? 0) > 0) ? 'dim' : ''}>
                <input type="checkbox" data-testid={`layer-${l.id}`} checked={vis[l.id]} onChange={(e) => setVis((v) => ({ ...v, [l.id]: e.target.checked }))} />
                <i style={{ background: l.swatch }} />{l.label}
              </label>
            ))}
            {space && <p className="muted small">Setbacks and envelope: <b>{space.label}</b>. Buildable ground {Math.round(space.buildableM2).toLocaleString('en-GB')} m².</p>}
            {meta && <p className="muted small leg"><i style={{ background: '#8fa4c0' }} />height measured <i style={{ background: '#a9b9cf' }} />from storeys <i style={{ background: '#d9c9a8' }} />estimated ({meta.counts.heightEstimated} of {meta.counts.buildings})</p>}
          </>}
        </div>
        <div className="view-btns">
          <button data-testid="view3d" onClick={() => api?.setView('3d')}>3D</button>
          <button data-testid="view2d" onClick={() => api?.setView('2d')}>Plan</button>
          <button onClick={() => api?.rotate(-30)} aria-label="Rotate left">⟲</button>
          <button onClick={() => api?.rotate(30)} aria-label="Rotate right">⟳</button>
          <button onClick={() => plot && api?.fitPlot(plot.ring.map((p) => frame.toLonLat(p)))} disabled={!plot}>Fit plot</button>
        </div>
        {status && !status.basemapOk && <div className="map-note">Basemap tiles could not be loaded; showing data on a plain background.</div>}
      </main>

      <aside className="right" data-testid="results">
        {!plot && <p className="muted pad">Results appear here once a valid plot has a road side.</p>}
        {plot && !ready && <div className="callout warn pad" data-testid="not-ready"><b>Cannot calculate yet</b><p>{validity ?? edgeIssues.join(' ')}</p></div>}
        {outcome && ready && <Results outcome={outcome} siteM2={siteM2} type={type} selectedId={sel?.design.id ?? null} onSelect={setSelId} edgeLabel={labelFor} stale={engine.pending} />}
        {ready && !outcome && engine.pending && <p className="muted pad">Calculating…</p>}
        {ready && engine.result && !engine.result.ok && <div className="callout bad pad"><b>This plot could not be processed</b><p>{engine.error ?? engine.result.issues.join(', ')}</p></div>}
        <footer className="foot">{meta?.attribution} · Basemap OpenFreeMap. Zone is your confirmation; nothing here is a legal determination.</footer>
      </aside>
    </div>
  );
}
