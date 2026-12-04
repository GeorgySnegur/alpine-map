// MapLibre setup. The whole style is built from the app state (theme, language,
// which layers are on) and applied with `setStyle(..., { diff: true })`, so
// MapLibre only changes what actually differs.
import {
  addProtocol,
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  ScaleControl,
  setWorkerUrl,
  type LayerSpecification,
  type MapGeoJSONFeature,
  type SourceSpecification,
  type StyleSpecification,
} from 'maplibre-gl';
// Self-hosted worker file: the CSP allows workers only from our own origin.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import { layers as basemapLayers, namedFlavor } from '@protomaps/basemaps';
import basemapJson from './generated/basemap.json';
import manifest from './generated/data-manifest.json';
import { registry } from './registry.ts';
import type { Lang, LayerDefinition, Theme } from './types.ts';

setWorkerUrl(new URL(workerUrl, window.location.href).href);
addProtocol('pmtiles', new Protocol().tile);

/** Land Salzburg, used for the first view. */
export const SALZBURG_BOUNDS: [[number, number], [number, number]] = [
  [12.07, 46.94],
  [13.99, 48.04],
];
/** Panning stops a bit outside the basemap extract. */
const MAX_BOUNDS: [[number, number], [number, number]] = [
  [11.2, 46.4],
  [14.85, 48.6],
];

const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
const PROTOMAPS_ATTRIBUTION = '<a href="https://protomaps.com">Protomaps</a>';

// `npm run fetch-basemap` fills this in. CI builds without the (gitignored)
// basemap file set VITE_NO_BASEMAP=1 and get a plain background instead.
const basemap = basemapJson as { file: string | null; build: string | null };
const BASEMAP_FILE =
  import.meta.env.VITE_NO_BASEMAP === '1' ? null : basemap.file;

const BACKGROUND: Record<Theme, string> = { light: '#e2dfda', dark: '#1f1f1f' };

export interface MapState {
  theme: Theme;
  lang: Lang;
  /** Layers switched on right now. */
  visible: Set<string>;
  /** Layers switched on at least once. Their data stays loaded. */
  loaded: Set<string>;
}

function absolute(path: string): string {
  return new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href)
    .href;
}

export function dataUrl(layerId: string): string | undefined {
  const file = (manifest.files as Record<string, string>)[layerId];
  return file ? absolute(file) : undefined;
}

export function styleLayerIds(layer: LayerDefinition): string[] {
  return layer.style('light').map((s) => `${layer.id}-${s.id}`);
}

function sourceFor(layer: LayerDefinition): SourceSpecification | undefined {
  const src = layer.source;
  switch (src.kind) {
    case 'geojson': {
      const url = dataUrl(layer.id);
      return url
        ? { type: 'geojson', data: url, attribution: OSM_ATTRIBUTION }
        : undefined;
    }
    case 'vector':
      return { type: 'vector', url: `pmtiles://${absolute(src.url)}` };
    case 'raster-dem':
      return {
        type: 'raster-dem',
        url: `pmtiles://${absolute(src.url)}`,
        encoding: src.encoding,
      };
  }
}

function overlayLayers(state: MapState): LayerSpecification[] {
  const out: LayerSpecification[] = [];
  for (const layer of registry) {
    if (!state.loaded.has(layer.id)) continue;
    const visibility = state.visible.has(layer.id) ? 'visible' : 'none';
    for (const spec of layer.style(state.theme)) {
      out.push({
        ...spec,
        id: `${layer.id}-${spec.id}`,
        source: layer.id,
        ...(layer.source.kind === 'vector'
          ? { 'source-layer': layer.source.sourceLayer }
          : {}),
        layout: { ...spec.layout, visibility },
      } as LayerSpecification);
    }
  }
  return out;
}

export function buildStyle(state: MapState): StyleSpecification {
  const sources: StyleSpecification['sources'] = {};
  for (const layer of registry) {
    if (!state.loaded.has(layer.id)) continue;
    const source = sourceFor(layer);
    if (source) sources[layer.id] = source;
  }

  let below: LayerSpecification[] = [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': BACKGROUND[state.theme] },
    },
  ];
  let labels: LayerSpecification[] = [];

  if (BASEMAP_FILE) {
    sources.protomaps = {
      type: 'vector',
      url: `pmtiles://${absolute(BASEMAP_FILE)}`,
      attribution: `${PROTOMAPS_ATTRIBUTION} ${OSM_ATTRIBUTION}`,
    };
    const all = basemapLayers('protomaps', namedFlavor(state.theme), {
      lang: state.lang,
    });
    // Basemap labels go on top of our layers, so town names stay readable.
    below = all.filter((l) => l.type !== 'symbol');
    labels = all.filter((l) => l.type === 'symbol');
  }

  return {
    version: 8,
    // Placeholders added after URL resolution: new URL() would encode the braces.
    glyphs: `${absolute('basemap/fonts/')}{fontstack}/{range}.pbf`,
    // Sprites are only used by the basemap's icons.
    ...(BASEMAP_FILE
      ? { sprite: absolute(`basemap/sprites/${state.theme}`) }
      : {}),
    sources,
    layers: [...below, ...overlayLayers(state), ...labels],
  };
}

export function createMap(
  container: HTMLElement,
  state: MapState,
  padding: { left: number; bottom: number },
): MapLibreMap {
  const map = new MapLibreMap({
    container,
    style: buildStyle(state),
    bounds: SALZBURG_BOUNDS,
    fitBoundsOptions: { padding: { top: 24, right: 24, ...padding } },
    maxBounds: MAX_BOUNDS,
    minZoom: 6,
    maxZoom: 16,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-right');
  map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
  return map;
}

/** Ids of every style layer that belongs to a visible overlay, top first. */
export function clickableLayerIds(state: MapState): string[] {
  return registry
    .filter((l) => state.visible.has(l.id) && l.source.kind === 'geojson')
    .flatMap(styleLayerIds)
    .reverse();
}

const REGION_ORDER = ['municipality', 'district', 'state'];

/** Municipality borders only show from this zoom on (see layers/regions.ts). */
const MUNICIPALITY_MIN_ZOOM = 9;

/**
 * Picks the feature a click means: any infrastructure feature first (top layer
 * wins), otherwise the most specific region whose border is visible.
 */
export function pickFeature(
  features: MapGeoJSONFeature[],
  zoom: number,
): MapGeoJSONFeature | undefined {
  const infra = features.find((f) => f.source !== 'regions');
  if (infra) return infra;
  const regions = features.filter(
    (f) =>
      f.source === 'regions' &&
      (zoom >= MUNICIPALITY_MIN_ZOOM || f.properties.class !== 'municipality'),
  );
  regions.sort(
    (a, b) =>
      REGION_ORDER.indexOf(String(a.properties.class)) -
      REGION_ORDER.indexOf(String(b.properties.class)),
  );
  return regions[0];
}
