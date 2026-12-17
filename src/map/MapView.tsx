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

export interface MapApi {
  startDrawing(): void;
  clearPlot(): void;
  setPlot(ring: PlotRing): void;
  setView(mode: '2d' | '3d'): void;
  rotate(deg: number): void;
  hideBuildings(ids: string[]): void;
}
interface Props {
  meta: SurroundingsMeta | null;
  onPlotChange(ring: PlotRing | null): void;
  onReady(api: MapApi): void;
  onStatus(s: { basemapOk: boolean; dataOk: boolean; message?: string }): void;
}

const FILL_COLORS = ['match', ['get', 'heightSource'], 'tag', '#8fa4c0', 'levels', '#a9b9cf', '#d9c9a8'] as const;

maplibregl.setWorkerUrl(workerUrl);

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

    (async () => {
      const { style, basemapOk } = await loadBasemapStyle();
      if (disposed || !el.current) return;
      const [w, s, e, n] = meta.bboxLonLat;
      map = new maplibregl.Map({
        container: el.current, style, center: [(w + e) / 2, (s + n) / 2], zoom: 16.6, pitch: 55, bearing: -25,
        maxPitch: 80, canvasContextAttributes: { antialias: true }, attributionControl: false,
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
      map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
      map.addControl(new maplibregl.AttributionControl({
        compact: false,
        customAttribution: `Surroundings: ${meta.attribution} · Basemap: OpenFreeMap © OpenMapTiles data from OpenStreetMap`,
      }), 'bottom-right');

      map.on('load', async () => {
        if (!map || disposed) return;
        let dataOk = true;
        try {
          map.addSource('buildings', { type: 'geojson', data: '/data/asoke.buildings.geojson' });
          map.addSource('roads', { type: 'geojson', data: '/data/asoke.roads.geojson' });
        } catch { dataOk = false; }
        map.addSource('coverage', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] } } });
        const pxPerM = ['interpolate', ['exponential', 2], ['zoom'], 10, 0.0135, 22, 55.2] as const;
        map.addLayer({ id: 'roads-casing', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#9aa3ad', 'line-width': ['*', ['+', ['get', 'widthM'], 1.2], pxPerM as never] } });
        map.addLayer({ id: 'roads', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#ffffff', 'line-width': ['*', ['get', 'widthM'], pxPerM as never] } });
        map.addLayer({ id: 'coverage-line', type: 'line', source: 'coverage',
          paint: { 'line-color': '#c2410c', 'line-width': 2, 'line-dasharray': [3, 2] } });
        map.addLayer({ id: 'buildings-3d', type: 'fill-extrusion', source: 'buildings', paint: {
          'fill-extrusion-color': FILL_COLORS as never, 'fill-extrusion-height': ['get', 'heightM'], 'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.92, 'fill-extrusion-vertical-gradient': true } });

        map.addSource('plot3d', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        map.addLayer({ id: 'plot-3d', type: 'fill-extrusion', source: 'plot3d', paint: {
          'fill-extrusion-color': '#2563eb', 'fill-extrusion-height': 1.2, 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.85 } });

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
              styles: { selectedPolygonColor: '#2563eb', selectedPolygonFillOpacity: 0.3, selectedPolygonOutlineColor: '#1d4ed8', selectedPolygonOutlineWidth: 3,
                selectionPointColor: '#ffffff', selectionPointOutlineColor: '#1d4ed8', midPointColor: '#f59e0b', midPointOutlineColor: '#ffffff' },
            }),
          ],
        });
        draw.start();

        const emit = () => {
          const feats = draw!.getSnapshot().filter((f) => f.geometry.type === 'Polygon' && f.properties.mode !== 'select');
          const poly = feats.find((f) => f.geometry.type === 'Polygon');
          const src = map!.getSource('plot3d') as maplibregl.GeoJSONSource | undefined;
          if (!poly || poly.geometry.type !== 'Polygon') { src?.setData({ type: 'FeatureCollection', features: [] }); return cbs.current.onPlotChange(null); }
          const ring = (poly.geometry.coordinates[0] as [number, number][]).slice(0, -1);
          src?.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: poly.geometry }] });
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

        const api: MapApi = {
          startDrawing: () => { for (const f of draw!.getSnapshot()) draw!.removeFeatures([f.id as string]); cbs.current.onPlotChange(null); draw!.setMode('polygon'); },
          clearPlot: () => { draw!.clear(); draw!.setMode('select'); cbs.current.onPlotChange(null); },
          setPlot: (ring) => {
            draw!.clear();
            const r9 = (v: number) => Math.round(v * 1e9) / 1e9; // Terra Draw rejects more than 9 decimals
            ring = ring.map((p) => [r9(p[0]), r9(p[1])]);
            const res = draw!.addFeatures([{ type: 'Feature', properties: { mode: 'polygon' }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } }]);
            const ok = res[0]?.valid; const id = res[0]?.id;
            if (!ok) console.warn('plot rejected by drawing library:', res[0]?.reason);
            if (ok && id) { draw!.setMode('select'); draw!.selectFeature(id); }
            emit();
            const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
            map!.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { top: 80, bottom: 80, left: 80, right: 80 }, maxZoom: 19.2, duration: 700 });
          },
          setView: (m) => map!.easeTo(m === '2d' ? { pitch: 0, bearing: 0, duration: 600 } : { pitch: 55, bearing: -25, duration: 600 }),
          hideBuildings: (ids) => map!.setFilter('buildings-3d', ids.length ? ['!', ['in', ['get', 'osmId'], ['literal', ids]]] : null),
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
