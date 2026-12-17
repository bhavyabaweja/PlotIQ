import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MapApi } from './map/MapView';
import type { PlotRing, SurroundingsMeta } from './map/types';
import { asokeFrame, type Pt } from './engine/geo/crs';
import { openRing, perimeter, toCCW, validatePlot } from './engine/geo/polygon';
import { overlappingFootprints, type Footprint } from './engine/geo/overlap';
import type { BuildingType, CheckResult, EdgeSpec, Facts, ZoneState } from './engine/model/types';
import { designFC, edgeMid, edgesFC, emptyFC, envelopeFC, ringsFC } from './map/layerData';
import { focusFor } from './map/highlight';
import { carryEdges, defaultEdges } from './state/plotState';
import { useEngine } from './state/engine';
import { SAMPLE_PLOTS, type SampleKind } from './samples';
import { EdgeTable, FactsBox, PlotStats, ROW_MAX, rowError, Seg, TYPES, ZoneBox, type PlotInput } from './ui/Inputs';
import { checkKey } from './ui/Checklist';
import { IconCube, IconFit, IconLayers, IconMinus, IconNorth, IconPlan, IconPlus, IconRotL, IconRotR, IconSidebar, Logo } from './ui/icons';
import { Results } from './ui/Results';
import './App.css';

const MapView = lazy(() => import('./map/MapView'));
const frame = asokeFrame();
const ISSUE_TEXT: Record<string, string> = {
  'too-few-vertices': 'A plot needs at least 3 corners.', 'self-intersecting': 'The boundary crosses itself. Move a corner so the sides do not cross.',
  'zero-area': 'The plot has no area.', 'too-small': 'The plot is under 100 m², too small for this tool.', 'too-large': 'The plot is over 100,000 m², too large for this tool.',
};
type Vis = { edges: boolean; strips: boolean; buildable: boolean; envelope: boolean; lane: boolean; design: boolean; surroundings: boolean; replaced: boolean };
const LAYER_DEFS: { id: keyof Vis; label: string; swatch: string; hint: string }[] = [
  { id: 'design', label: 'Selected design', swatch: '#0f766e', hint: 'The generated massing, floor by floor' },
  { id: 'envelope', label: 'Height envelope', swatch: '#6366f1', hint: 'The 2:1 height limit from the road, cut to the buildable ground' },
  { id: 'buildable', label: 'Buildable ground', swatch: '#16a34a', hint: 'What is left of the plot after the setbacks' },
  { id: 'strips', label: 'Setbacks', swatch: '#dc2626', hint: 'Ground you cannot build on: road and neighbour setbacks, open space around buildings' },
  { id: 'lane', label: 'Fire lane (high-rise)', swatch: '#f59e0b', hint: '6 m band around a high-rise building' },
  { id: 'edges', label: 'Plot sides', swatch: '#d97706', hint: 'Orange = road side, grey = neighbour' },
  { id: 'replaced', label: 'Existing buildings replaced', swatch: '#b45309', hint: 'OSM buildings standing on the plot, assumed demolished' },
  { id: 'surroundings', label: 'Surroundings', swatch: '#b3bcc9', hint: 'OpenStreetMap buildings and roads' },
];
const centroid = (r: Pt[]): Pt => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const ZONE_RESET_M = 25;

interface PlotState extends PlotInput { assumed: boolean }

export default function App() {
  const [meta, setMeta] = useState<SurroundingsMeta | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [api, setApi] = useState<MapApi | null>(null);
  const [status, setStatus] = useState<{ basemapOk: boolean; dataOk: boolean } | null>(null);
  const [footprints, setFootprints] = useState<Footprint[]>([]);
  const features = useRef(new Map<string, GeoJSON.Feature>());
  const [plot, setPlot] = useState<PlotState | null>(null);
  const [kind, setKind] = useState<SampleKind | 'drawn'>('drawn');
  const fresh = useRef(true);
  const [type, setType] = useState<BuildingType>('condo');
  const [zone, setZone] = useState<ZoneState>({ id: 'ya9', confirmation: 'unconfirmed' });
  const confirmedAt = useRef<Pt | null>(null);
  const [zoneReset, setZoneReset] = useState(false);
  const [facts, setFacts] = useState<Facts>({});
  const [selId, setSelId] = useState<string | null>(null);
  const [focus, setFocusCheck] = useState<CheckResult | null>(null);
  const [vis, setVis] = useState<Vis>({ edges: true, strips: true, buildable: true, envelope: true, lane: true, design: true, surroundings: true, replaced: false });
  const [layersOpen, setLayersOpen] = useState(() => window.innerWidth >= 1500); // collapsed on laptop screens so the map stays the focus
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [view3d, setView3d] = useState(true);
  const engine = useEngine();

  useEffect(() => { fetch('/data/demo.meta.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(setMeta).catch(() => setDataError('The surroundings data could not be loaded. Plot analysis still works, but no neighbouring buildings are shown.')); }, []);
  useEffect(() => {
    fetch('/data/demo.buildings.geojson').then((r) => r.json()).then((fc) => {
      setFootprints(fc.features.map((f: GeoJSON.Feature & { properties: { osmId: string } }) => {
        features.current.set(f.properties.osmId, f);
        const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
        const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
        return { id: f.properties.osmId, rings: polys.map((p) => openRing(p[0].map((c) => frame.toLocal([c[0], c[1]])))) } as Footprint;
      }));
    }).catch(() => undefined);
  }, []);

  const onPlotChange = useCallback((ll: PlotRing | null) => {
    if (!ll) { setPlot(null); fresh.current = true; return; }
    const ring: Pt[] = toCCW(openRing(ll.map((p) => frame.toLocal(p))));
    const isFresh = fresh.current; fresh.current = false;
    // a confirmation belongs to one place: a new plot, or one moved away from where it was confirmed, loses it
    if (confirmedAt.current && (isFresh || Math.hypot(centroid(ring)[0] - confirmedAt.current[0], centroid(ring)[1] - confirmedAt.current[1]) > ZONE_RESET_M)) {
      confirmedAt.current = null; setZone((z) => ({ ...z, confirmation: 'unconfirmed' })); setZoneReset(true);
    }
    setPlot((prev) => (isFresh || !prev
      ? { ring, edges: defaultEdges(ring), assumed: true }
      : { ring, edges: carryEdges(prev.ring, prev.edges, ring), assumed: prev.assumed }));
  }, []);
  const setEdges = useCallback((edges: EdgeSpec[]) => setPlot((p) => (p ? { ...p, edges, assumed: false } : p)), []);
  const changeZone = (z: ZoneState) => { setZone(z); setZoneReset(false); confirmedAt.current = z.confirmation === 'user-confirmed' && plot ? centroid(plot.ring) : null; };

  const valid = useMemo(() => (plot ? validatePlot(plot.ring) : null), [plot]);
  const edgeIssues = useMemo(() => (plot ? plot.edges.flatMap((e, i) => { const r = rowError(e); return r ? [`Side ${i + 1}: ${r}`] : []; }) : []), [plot]);
  const ready = !!plot && !!valid?.ok && edgeIssues.length === 0;
  const validity = valid && !valid.ok ? valid.issues.map((i) => ISSUE_TEXT[i] ?? i).join(' ') : null;

  const { run, retry } = engine;
  useEffect(() => { run(ready ? { ring: plot!.ring, edges: plot!.edges, type, zone, facts } : null); }, [run, ready, plot, type, zone, facts]);

  const res = engine.result && engine.result.ok ? engine.result : null;
  const outcome = res?.outcome ?? null;
  const sel = outcome?.designs.find((d) => d.design.id === selId) ?? outcome?.designs[0] ?? null;
  const space = res ? res.spaces[sel?.metrics.regime ?? 'L'] : null;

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
    api.setData('design', sel ? designFC(sel.design.buildings.flatMap((b) => b.floors), ['#0f766e', '#12897f']) : emptyFC());
  }, [api, space, res, sel]);
  useEffect(() => { if (api) for (const l of LAYER_DEFS) api.setVisible(l.id, vis[l.id]); }, [api, vis]);

  // checklist row -> restriction drawn on the map; cleared when the design or plot it described changes
  const focusKey = focus ? checkKey(focus) : null;
  useEffect(() => {
    if (!api) return;
    const cur = focus && sel ? sel.report.checks.find((c) => checkKey(c) === checkKey(focus)) : undefined;
    if (!cur || !sel || !res) { if (focus) setFocusCheck(null); api.setFocus(emptyFC(), null); return; }
    const f = focusFor(cur, res.plot, sel.design, res.lanes[sel.design.id] ?? []);
    if (!f) { api.setFocus(emptyFC(), null); return; }
    api.setFocus(f.fc, f.boost);
    if (f.boost === 'envelope' && !vis.envelope) setVis((v) => ({ ...v, envelope: true }));
    if (f.boost === 'lane' && !vis.lane) setVis((v) => ({ ...v, lane: true }));
  }, [api, focus, sel, res]); // eslint-disable-line react-hooks/exhaustive-deps
  const focusNote = useMemo(() => (focus && sel && res ? focusFor(focus, res.plot, sel.design, res.lanes[sel.design.id] ?? [])?.note ?? null : null), [focus, sel, res]);

  const overlaps = useMemo(() => (plot && valid?.ok ? overlappingFootprints(plot.ring, footprints) : []), [plot, valid, footprints]);
  useEffect(() => { api?.hideBuildings(overlaps.map((o) => o.id)); }, [api, overlaps]);
  // outside the baked box only the basemap's low-detail buildings exist; say so, and hide those wholly inside the plot
  const coverage = useMemo(() => {
    if (!plot || !meta) return 'none' as const;
    const [w, s, e, n] = meta.bboxLonLat;
    const out = plot.ring.map((p) => frame.toLonLat(p)).filter(([lo, la]) => lo < w || lo > e || la < s || la > n).length;
    return out === 0 ? ('inside' as const) : out === plot.ring.length ? ('outside' as const) : ('partial' as const);
  }, [plot, meta]);
  useEffect(() => { api?.maskFallback(plot && valid?.ok && coverage !== 'inside' ? plot.ring.map((p) => frame.toLonLat(p)) : null); }, [api, plot, valid, coverage]);
  useEffect(() => {
    const fs = overlaps.map((o) => features.current.get(o.id)).filter((f): f is GeoJSON.Feature => !!f);
    api?.setData('replaced', { type: 'FeatureCollection', features: fs });
  }, [api, overlaps]);

  const siteM2 = res ? res.plot.a2 / 2e6 : 0;
  const startFresh = (k: SampleKind | 'drawn', fn: () => void) => { fresh.current = true; setSelId(null); setFocusCheck(null); setKind(k); fn(); };
  const first = engine.pending && !engine.result;
  const empty = !plot;

  return (
    <div className="app" style={{ ['--lw' as string]: leftOpen ? 'var(--lw-open)' : '0px', ['--rw' as string]: rightOpen ? 'var(--rw-open)' : '0px' }}>
      <a className="skip" href="#results">Skip to results</a>
      <header className="top">
        <div className="brand"><Logo /><div><h1>PlotIQ</h1><span>Bangkok Development Feasibility</span></div></div>
        <div className="top-right">
          <div className="top-status" data-testid="calc-status" role="status" aria-live="polite">
            {engine.pending ? <span className="busy">Recalculating…</span> : engine.error ? <span className="bad">Calculation error</span> : engine.ms !== null ? <span>Calculated in {engine.ms} ms</span> : <span>Ready</span>}
          </div>
          <button className={`icon-btn ${leftOpen ? '' : 'off'}`} onClick={() => setLeftOpen((o) => !o)} aria-pressed={leftOpen} aria-label="Show or hide the inputs panel" title="Inputs panel"><IconSidebar /></button>
          <button className={`icon-btn flip ${rightOpen ? '' : 'off'}`} onClick={() => setRightOpen((o) => !o)} aria-pressed={rightOpen} aria-label="Show or hide the results panel" title="Results panel"><IconSidebar /></button>
        </div>
      </header>

      <aside className="left" aria-label="Inputs" hidden={!leftOpen}>
        <ZoneBox zone={zone} onChange={changeZone} resetNote={zoneReset} canConfirm={!!plot} />

        <section aria-labelledby="h-plot">
          <h2 id="h-plot"><i>1</i> Plot</h2>
          <div className="row">
            <button className="primary" data-testid="draw" onClick={() => startFresh('drawn', () => api?.startDrawing())} disabled={!api}>Draw plot</button>
            <button data-testid="clear" onClick={() => startFresh('drawn', () => api?.clearPlot())} disabled={!api}>Clear</button>
          </div>
          <p className="muted small">Click the map to place corners and click the first corner to close. Then drag corners, click an orange midpoint to add one, right-click a corner to delete it.</p>
          <div className="samples"><span className="muted small">Demo plots (made-up shapes):</span>
            <div className="row wrap">{SAMPLE_PLOTS.filter((s) => s.kind === 'demo').map((s) => <button key={s.id} data-testid={`sample-${s.id}`} onClick={() => startFresh(s.kind, () => api?.setPlot(s.ring.map((p) => frame.toLonLat(p))))} disabled={!api}>{s.label}</button>)}</div>
            <span className="muted small">Stress test (synthetic):</span>
            <div className="row wrap">{SAMPLE_PLOTS.filter((s) => s.kind === 'stress').map((s) => <button key={s.id} className="stress" data-testid={`sample-${s.id}`} onClick={() => startFresh(s.kind, () => api?.setPlot(s.ring.map((p) => frame.toLonLat(p))))} disabled={!api}>{s.label}</button>)}</div>
          </div>
          {plot ? <PlotStats areaM2={valid && valid.issues.every((i) => i !== 'self-intersecting' && i !== 'too-few-vertices') ? valid.areaM2 : null} perimM={valid?.ok ? perimeter(plot.ring) : null} corners={plot.ring.length} validity={validity} replaced={overlaps.length} kind={kind} coverage={coverage} /> : <p className="muted small">No plot yet.</p>}
        </section>

        {plot && valid?.ok && (
          <section aria-labelledby="h-roads">
            <h2 id="h-roads"><i>2</i> Sides and roads</h2>
            <p className="muted small">Mark each side that faces a public road and give its right-of-way (ROW), the full road width. Map road widths are for drawing only. You can also click a number on the map.</p>
            <EdgeTable plot={plot} onChange={setEdges} assumed={plot.assumed} />
          </section>
        )}

        <section aria-labelledby="h-type">
          <h2 id="h-type"><i>{plot && valid?.ok ? 3 : 2}</i> Building type</h2>
          <Seg<BuildingType> value={type} options={TYPES} onChange={setType} testid="type" />
          <FactsBox facts={facts} type={type} onChange={setFacts} />
        </section>
      </aside>

      <main className="stage" aria-label="Map">
        <Suspense fallback={null}>
          <MapView meta={meta} onPlotChange={onPlotChange} onReady={setApi} onStatus={setStatus} />
        </Suspense>
        {!api && !dataError && <div className="map-loading" data-testid="map-loading" role="status"><span className="spinner" aria-hidden="true" />Loading map and surroundings…</div>}
        {dataError && <div className="map-note" role="alert">{dataError}</div>}
        {api && empty && <div className="empty-hint"><IconLayers /> Draw a plot on the map, or pick a demo plot on the left.</div>}
        {engine.pending && api && <div className="map-chip" data-testid="map-busy" role="status">Updating…</div>}
        {api && (coverage === 'outside' || coverage === 'partial') && <div className="map-note low" data-testid="coverage-note" role="status"><b>{coverage === 'outside' ? 'Outside the detailed area.' : 'Plot reaches past the detailed area.'}</b> Surroundings there are the basemap's own buildings: heights only where OpenStreetMap has them, lighter grey = height unknown (about 5 m shown). Existing buildings partly under the plot stay visible.</div>}
        {focusNote && <div className="focus-note" data-testid="focus-note">{focusNote}</div>}

        <div className="layers" data-testid="layers">
          <button className="layers-head" onClick={() => setLayersOpen((o) => !o)} aria-expanded={layersOpen}><IconLayers /> Layers <span aria-hidden="true">{layersOpen ? '–' : '+'}</span></button>
          {layersOpen && <>
            {LAYER_DEFS.map((l) => {
              const dim = (l.id === 'lane' && !(res && sel && (res.lanes[sel.design.id]?.length ?? 0) > 0)) || (l.id === 'replaced' && overlaps.length === 0);
              return (
                <label key={l.id} title={l.hint} className={dim ? 'dim' : ''}>
                  <input type="checkbox" data-testid={`layer-${l.id}`} checked={vis[l.id]} onChange={(e) => setVis((v) => ({ ...v, [l.id]: e.target.checked }))} />
                  <i style={{ background: l.swatch }} />{l.label}{l.id === 'replaced' && overlaps.length > 0 ? ` (${overlaps.length})` : ''}
                </label>
              );
            })}
            {space && <p className="muted small">Setbacks and envelope follow {space.label}.</p>}
            {meta && <p className="muted small leg"><i style={{ background: '#b3bcc9' }} />OSM-reported height <i style={{ background: '#c4cad4' }} />from storeys <i style={{ background: '#d6d9de' }} />estimated from type ({meta.counts.heightEstimated} of {meta.counts.buildings})</p>}
            <p className="muted small leg"><i style={{ background: '#d2d6dd' }} />Basemap building, OSM height <i style={{ background: '#e7e9ed' }} />Basemap building, height unknown (about 5 m). Outside the detailed area only.</p>
          </>}
        </div>

        <div className="toolbar" role="toolbar" aria-label="Map controls">
          <button onClick={() => api?.zoom(1)} aria-label="Zoom in" title="Zoom in"><IconPlus /></button>
          <button onClick={() => api?.zoom(-1)} aria-label="Zoom out" title="Zoom out"><IconMinus /></button>
          <span className="sep" />
          <button className={view3d ? 'on' : ''} data-testid="view3d" onClick={() => { api?.setView('3d'); setView3d(true); }} aria-label="3D view" aria-pressed={view3d} title="3D view"><IconCube /></button>
          <button className={!view3d ? 'on' : ''} data-testid="view2d" onClick={() => { api?.setView('2d'); setView3d(false); }} aria-label="Plan view" aria-pressed={!view3d} title="Plan view (top down)"><IconPlan /></button>
          <span className="sep" />
          <button onClick={() => api?.rotate(-30)} aria-label="Rotate left 30 degrees" title="Rotate left"><IconRotL /></button>
          <button onClick={() => api?.rotate(30)} aria-label="Rotate right 30 degrees" title="Rotate right"><IconRotR /></button>
          <button onClick={() => api?.resetNorth()} aria-label="Face north" title="Face north"><IconNorth /></button>
          <span className="sep" />
          <button onClick={() => plot && api?.fitPlot(plot.ring.map((p) => frame.toLonLat(p)))} disabled={!plot} aria-label="Zoom to plot" title="Zoom to plot"><IconFit /></button>
        </div>
        {status && !status.basemapOk && <div className="map-note low" role="status">Basemap tiles could not be loaded; showing data on a plain background.</div>}
      </main>

      <aside className="right" id="results" data-testid="results" aria-label="Results" hidden={!rightOpen} tabIndex={-1}>
        {empty && (
          <div className="onboard" data-testid="onboarding">
            <h2>What PlotIQ does</h2>
            <p>Draw a plot in Bangkok zone ย.9. PlotIQ shows what the building rules allow on it and generates concept massings to compare.</p>
            <ol>
              <li><b>Draw or pick a plot</b><span>Mark which sides face a road and enter the road width.</span></li>
              <li><b>See the rules on the map</b><span>Setbacks, the 2:1 height limit and the fire lane appear as layers.</span></li>
              <li><b>Compare two designs</b><span>Switch the 3D view, open the checklist, and click a rule to see its restriction.</span></li>
            </ol>
            <p className="muted small">Quickest start: choose a demo plot on the left. Results are concept studies, not approvals.</p>
          </div>
        )}
        {plot && !ready && <div className="callout warn pad" data-testid="not-ready"><b>Cannot calculate yet</b><p>{validity ?? edgeIssues.join(' ')}</p></div>}
        {first && ready && <div className="skeleton" data-testid="skeleton" aria-label="Calculating"><div /><div /><div /><div className="tall" /></div>}
        {outcome && ready && <Results outcome={outcome} siteM2={siteM2} nSides={plot!.ring.length} type={type} selectedId={sel?.design.id ?? null} onSelect={(id) => { setSelId(id); setFocusCheck(null); }} edgeLabel={labelFor} stale={engine.pending}
          buildableM2={space?.buildableM2 ?? null} maxFloors={space?.maxFloors ?? null} focusKey={focusKey} focusNote={focusNote} onFocus={setFocusCheck} />}
        {ready && engine.error && (
          <div className="callout bad pad" role="alert" data-testid="calc-error"><b>The calculation failed</b><p>{engine.error}</p><button onClick={retry}>Try again</button></div>
        )}
        {ready && engine.result && !engine.result.ok && !engine.error && <div className="callout bad pad" role="alert"><b>This plot could not be processed</b><p>{engine.result.issues.map((i) => ISSUE_TEXT[i] ?? i).join(' ') || 'Check the plot shape and the road widths.'}</p></div>}
        <footer className="foot">PlotIQ is a concept-study aid. Zone ย.9 is confirmed by you and not verified. Nothing here is a legal determination or approval. <ROWNote /></footer>
      </aside>
    </div>
  );
}
const ROWNote = () => <span className="sr">Road widths are limited to {ROW_MAX} m.</span>;
