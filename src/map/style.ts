import type { StyleSpecification } from 'maplibre-gl';

export const BASEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const FALLBACK: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#eef1f4' } }],
};

/**
 * Load the OpenFreeMap "liberty" style, drop its own building layers (our baked, attributed
 * surroundings replace them so there is one clear coverage boundary), and fall back to a plain
 * background if the style cannot be fetched.
 */
export async function loadBasemapStyle(): Promise<{ style: StyleSpecification; basemapOk: boolean }> {
  try {
    const r = await fetch(BASEMAP_STYLE_URL, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    const style = (await r.json()) as StyleSpecification;
    style.layers = style.layers.filter((l) => !/^building/.test(l.id));
    return { style, basemapOk: true };
  } catch {
    return { style: FALLBACK, basemapOk: false };
  }
}
