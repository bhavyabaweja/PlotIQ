import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import {
  TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode, ValidateNotSelfIntersecting,
} from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import { loadBasemapStyle } from './style';
import type { PlotRing, SurroundingsMeta } from './types';
import { DEMO_VIEW } from '../samples';

export interface MapApi {
  startDrawing(): void;
  clearPlot(): void;
  setPlot(ring: PlotRing): void;
  setView(mode: '2d' | '3d'): void;
  rotate(deg: number): void;
  hideBuildings(ids: string[]): void;
  maskFallback(plot: PlotRing | null): void;
  setData(id: LayerId, fc: GeoJSON.FeatureCollection): void;
  setVisible(group: LayerGroup, on: boolean): void;
  setEdgeLabels(items: EdgeLabel[]): void;
  fitPlot(ring: PlotRing): void;
  zoom(delta: number): void;
  resetNorth(): void;
  setFocus(fc: GeoJSON.FeatureCollection, boost: 'envelope' | 'lane' | null): void;
  getView(): { pitch: number; bearing: number };
}
export type LayerId = 'edges' | 'strips' | 'buildable' | 'lane' | 'envelope' | 'design' | 'focus' | 'replaced';
export type LayerGroup = 'edges' | 'strips' | 'buildable' | 'lane' | 'envelope' | 'design' | 'surroundings' | 'replaced';
export interface EdgeLabel { at: [number, number]; text: string; role: 'road' | 'neighbour'; onClick(): void }
interface Props {
  meta: SurroundingsMeta | null;
  onPlotChange(ring: PlotRing | null): void;
  onReady(api: MapApi): void;
  onStatus(s: { basemapOk: boolean; dataOk: boolean; message?: string }): void;
}

// muted greys so the proposed development stands out; three shades keep the height source readable
const FILL_COLORS = ['match', ['get', 'heightSource'], 'tag', '#b3bcc9', 'levels', '#c4cad4', '#d6d9de'] as const;

maplibregl.setWorkerUrl(workerUrl);

/** Hide fallback buildings inside the detailed box and any that lie wholly inside the plot (they would be demolished). */
function fallbackFilter(box: GeoJSON.Polygon, plot: GeoJSON.Polygon | null) {
  const f: unknown[] = ['all', ['!', ['has', 'hide_3d']], ['!', ['within', box]]];
  if (plot) f.push(['!', ['within', plot]]);
  return f as never;
}

export default function MapView({ meta, onPlotChange, onReady, onStatus }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const cbs = useRef({ onPlotChange, onReady, onStatus });
  cbs.current = { onPlotChange, onReady, onStatus };
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    if (!el.current || !meta) return;
    let disposed = false;
    let map: maplibregl.Map | null = null;
    let draw: TerraDraw | null = null;
    let markers: maplibregl.Marker[] = [];
    let fallbackBox: GeoJSON.Polygon | null = null;

    (async () => {
      const { style, basemapOk, buildingSource } = await loadBasemapStyle();
      if (disposed || !el.current) return;
      const [w, s, e, n] = meta.bboxLonLat;
      map = new maplibregl.Map({
        container: el.current, style, center: DEMO_VIEW, zoom: 17, pitch: 55, bearing: -25,
        maxPitch: 80, canvasContextAttributes: { antialias: true }, attributionControl: false,
      });
      map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
      // one attribution line: the ODbL credit for OSM data and the basemap credits (OpenFreeMap, OpenMapTiles)
      map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors (ODbL) · <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a>' }), 'bottom-right');

      map.on('load', async () => {
        if (!map || disposed) return;
        let dataOk = true;
        try {
          map.addSource('buildings', { type: 'geojson', data: '/data/demo.buildings.geojson' });
          map.addSource('roads', { type: 'geojson', data: '/data/demo.roads.geojson' });
        } catch { dataOk = false; }
        map.addSource('coverage', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] } } });
        // outside the detailed box: the basemap's own buildings, low detail. OpenMapTiles gives render_height from the OSM height or
        // levels tag and 5 m when neither exists, so 5 m is shown in a lighter shade as "height unknown". Hidden inside the box (baked data is used there).
        if (buildingSource) {
          const box = { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] } as GeoJSON.Polygon;
          map.addLayer({ id: 'fallback-3d', type: 'fill-extrusion', source: buildingSource, 'source-layer': 'building', minzoom: 14, filter: fallbackFilter(box, null), paint: {
            'fill-extrusion-color': ['case', ['<=', ['coalesce', ['get', 'render_height'], 5], 5], '#e7e9ed', '#d2d6dd'],
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.75, 'fill-extrusion-vertical-gradient': false } });
          fallbackBox = box;
        }
        const pxPerM = ['interpolate', ['exponential', 2], ['zoom'], 10, 0.0135, 22, 55.2] as const;
        map.addLayer({ id: 'roads-casing', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#9aa3ad', 'line-width': ['*', ['+', ['get', 'widthM'], 1.2], pxPerM as never] } });
        map.addLayer({ id: 'roads', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#ffffff', 'line-width': ['*', ['get', 'widthM'], pxPerM as never] } });
        map.addLayer({ id: 'coverage-line', type: 'line', source: 'coverage',
          paint: { 'line-color': '#c2410c', 'line-width': 2, 'line-dasharray': [3, 2] } });
        map.addLayer({ id: 'buildings-3d', type: 'fill-extrusion', source: 'buildings', paint: {
          'fill-extrusion-color': FILL_COLORS as never, 'fill-extrusion-height': ['get', 'heightM'], 'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.8, 'fill-extrusion-vertical-gradient': false } });

        const empty = { type: 'FeatureCollection', features: [] } as GeoJSON.FeatureCollection;
        for (const id of ['edges', 'strips', 'buildable', 'lane', 'envelope', 'design', 'focus', 'replaced']) map.addSource(id, { type: 'geojson', data: empty });
        map.addLayer({ id: 'strips-fill', type: 'fill', source: 'strips', paint: { 'fill-color': '#dc2626', 'fill-opacity': 0.34 } });
        map.addLayer({ id: 'buildable-fill', type: 'fill', source: 'buildable', paint: { 'fill-color': '#16a34a', 'fill-opacity': 0.4 } });
        map.addLayer({ id: 'buildable-line', type: 'line', source: 'buildable', paint: { 'line-color': '#15803d', 'line-width': 2, 'line-dasharray': [2, 1.5] } });
        map.addLayer({ id: 'lane-fill', type: 'fill', source: 'lane', paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.5 } });
        map.addLayer({ id: 'replaced-3d', type: 'fill-extrusion', source: 'replaced', paint: { 'fill-extrusion-color': '#b45309', 'fill-extrusion-height': ['get', 'heightM'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.55 } });
        map.addLayer({ id: 'edges-line', type: 'line', source: 'edges', layout: { 'line-cap': 'round' }, paint: {
          'line-color': ['match', ['get', 'role'], 'road', '#d97706', '#475569'], 'line-width': ['match', ['get', 'role'], 'road', 6, 3.5] } });
        map.addLayer({ id: 'design-3d', type: 'fill-extrusion', source: 'design', paint: {
          'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': ['get', 'top'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': 0.97, 'fill-extrusion-vertical-gradient': false } });
        map.addLayer({ id: 'focus-fill', type: 'fill', source: 'focus', filter: ['==', ['get', 'kind'], 'fill'], paint: { 'fill-color': '#facc15', 'fill-opacity': 0.55 } });
        map.addLayer({ id: 'focus-line', type: 'line', source: 'focus', filter: ['==', ['get', 'kind'], 'line'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#111827', 'line-width': 4, 'line-dasharray': [1.2, 1] } });
        // translucent envelope is drawn after the design so it tints it instead of hiding it (extrusions write depth)
        map.addLayer({ id: 'envelope-3d', type: 'fill-extrusion', source: 'envelope', paint: {
          'fill-extrusion-color': '#6366f1', 'fill-extrusion-height': ['get', 'top'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': 0.16 } });

        draw = new TerraDraw({
          adapter: new TerraDrawMapLibreGLAdapter({ map }),
          modes: [
            new TerraDrawPolygonMode({
              validation: (f) => ValidateNotSelfIntersecting(f),
              styles: { fillColor: '#2563eb', fillOpacity: 0.28, outlineColor: '#1d4ed8', outlineWidth: 3, closingPointColor: '#ffffff', closingPointOutlineColor: '#1d4ed8' },
            }),
            new TerraDrawSelectMode({
              validation: (f) => ValidateNotSelfIntersecting(f),
              flags: { polygon: { feature: { draggable: true, rotateable: false, scaleable: false,
                coordinates: { midpoints: true, draggable: true, deletable: true } } } },
              styles: { selectedPolygonColor: '#2563eb', selectedPolygonFillOpacity: 0.03, selectedPolygonOutlineColor: '#1d4ed8', selectedPolygonOutlineWidth: 3,
                selectionPointColor: '#ffffff', selectionPointOutlineColor: '#1d4ed8', midPointColor: '#f59e0b', midPointOutlineColor: '#ffffff' },
            }),
          ],
        });
        draw.start();

        const emit = () => {
          const feats = draw!.getSnapshot().filter((f) => f.geometry.type === 'Polygon' && f.properties.mode !== 'select');
          const poly = feats.find((f) => f.geometry.type === 'Polygon');
          if (!poly || poly.geometry.type !== 'Polygon') return cbs.current.onPlotChange(null);
          const ring = (poly.geometry.coordinates[0] as [number, number][]).slice(0, -1);
          cbs.current.onPlotChange(ring.length >= 3 ? ring : null);
        };
        const keepOnlyLatest = (id: string | number) => {
          for (const f of draw!.getSnapshot()) if (f.geometry.type === 'Polygon' && f.id !== id) draw!.removeFeatures([f.id as string]);
        };
        draw.on('finish', (id, ctx) => {
          if (ctx.action === 'draw') { keepOnlyLatest(id); draw!.setMode('select'); draw!.selectFeature(id); }
          emit();
        });
        draw.on('change', (_ids, type) => { if (type === 'update' || type === 'delete') emit(); });

        // leave any half-drawn polygon first, then clear; Terra Draw throws if an in-progress feature is deleted twice
        const resetDraw = () => { try { draw!.setMode('select'); } catch { /* already in select mode */ } try { draw!.clear(); } catch { /* nothing to clear */ } };
        const api: MapApi = {
          startDrawing: () => { resetDraw(); cbs.current.onPlotChange(null); draw!.setMode('polygon'); },
          clearPlot: () => { resetDraw(); cbs.current.onPlotChange(null); },
          setPlot: (ring) => {
            resetDraw();
            const r9 = (v: number) => Math.round(v * 1e9) / 1e9; // Terra Draw rejects more than 9 decimals
            ring = ring.map((p) => [r9(p[0]), r9(p[1])]);
            const res = draw!.addFeatures([{ type: 'Feature', properties: { mode: 'polygon' }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } }]);
            const ok = res[0]?.valid; const id = res[0]?.id;
            if (!ok) console.warn('plot rejected by drawing library:', res[0]?.reason);
            if (ok && id) { draw!.setMode('select'); draw!.selectFeature(id); }
            emit();
            api.fitPlot(ring);
          },
          fitPlot: (ring) => {
            const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
            map!.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { top: 90, bottom: 110, left: 70, right: 70 }, maxZoom: 18.6, duration: 700 });
          },
          setData: (id, fc) => (map!.getSource(id) as maplibregl.GeoJSONSource).setData(fc),
          setVisible: (g, on) => {
            const ids: Record<LayerGroup, string[]> = { edges: ['edges-line'], strips: ['strips-fill'], buildable: ['buildable-fill', 'buildable-line'], lane: ['lane-fill'], envelope: ['envelope-3d'], design: ['design-3d'], surroundings: ['buildings-3d', 'fallback-3d'], replaced: ['replaced-3d'] };
            for (const l of ids[g]) if (map!.getLayer(l)) map!.setLayoutProperty(l, 'visibility', on ? 'visible' : 'none');
            if (g === 'edges') for (const m of markers) m.getElement().style.display = on ? '' : 'none';
          },
          zoom: (d) => map!.easeTo({ zoom: map!.getZoom() + d, duration: 250 }),
          resetNorth: () => map!.easeTo({ bearing: 0, duration: 400 }),
          getView: () => ({ pitch: map!.getPitch(), bearing: map!.getBearing() }),
          setFocus: (fc, boost) => {
            (map!.getSource('focus') as maplibregl.GeoJSONSource).setData(fc);
            map!.setPaintProperty('envelope-3d', 'fill-extrusion-opacity', boost === 'envelope' ? 0.42 : 0.16);
            map!.setPaintProperty('lane-fill', 'fill-opacity', boost === 'lane' ? 0.9 : 0.5);
          },
          setEdgeLabels: (items) => {
            for (const m of markers) m.remove();
            markers = items.map((it) => {
              const d = document.createElement('button');
              d.className = `edge-label ${it.role}`; d.textContent = it.text; d.title = 'Click to switch between road and neighbour'; d.setAttribute('aria-label', `${it.text}. Side ${it.text.split(' ')[0]} is a ${it.role}; press to switch it`);
              d.onclick = (e) => { e.stopPropagation(); it.onClick(); };
              return new maplibregl.Marker({ element: d }).setLngLat(it.at).addTo(map!);
            });
          },
          setView: (m) => map!.easeTo(m === '2d' ? { pitch: 0, bearing: 0, duration: 600 } : { pitch: 55, bearing: -25, duration: 600 }),
          hideBuildings: (ids) => map!.setFilter('buildings-3d', ids.length ? ['!', ['in', ['get', 'osmId'], ['literal', ids]]] : null),
          maskFallback: (ring) => {
            if (!fallbackBox || !map!.getLayer('fallback-3d')) return;
            map!.setFilter('fallback-3d', fallbackFilter(fallbackBox, ring ? { type: 'Polygon', coordinates: [[...ring, ring[0]]] } : null));
          },
          rotate: (d) => map!.easeTo({ bearing: map!.getBearing() + d, duration: 400 }),
        };
        (window as unknown as { __bm: unknown }).__bm = { map, draw, api };
        cbs.current.onReady(api);
        cbs.current.onStatus({ basemapOk, dataOk });
        setBooted(true);
      });
      map.on('error', (ev) => console.warn('map error', (ev as unknown as { error?: Error }).error?.message));
    })();

    return () => { disposed = true; try { draw?.stop(); } catch { /* already stopped */ } map?.remove(); };
  }, [meta]);

  return <div ref={el} className="map" data-booted={booted} />;
}
