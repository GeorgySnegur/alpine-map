// MapLibre's CSS first, so our style.css can override it.
import 'maplibre-gl/dist/maplibre-gl.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './style.css';
import { Popup, type Map as MapLibreMap } from 'maplibre-gl';
import manifest from './generated/data-manifest.json';
import { renderPanel, renderPopup, type Panel } from './controls.ts';
import { detectLang, STORAGE_KEY, t, type StringKey } from './i18n.ts';
import {
  buildStyle,
  clickableLayerIds,
  createMap,
  pickFeature,
  type MapState,
} from './map.ts';
import { popupContent } from './popup.ts';
import { registry } from './registry.ts';
import type { GeoJsonLayer, Lang, Theme } from './types.ts';

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const narrowQuery = window.matchMedia('(max-width: 640px)');

function storedLang(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage can be blocked; fall back to the browser language
  }
}

const initial = registry.filter((l) => l.defaultVisible).map((l) => l.id);
const state: MapState = {
  theme: darkQuery.matches ? 'dark' : 'light',
  lang: detectLang(storedLang(), navigator.languages),
  visible: new Set(initial),
  loaded: new Set(initial),
};

const mapContainer = document.getElementById('map')!;
const panelSlot = document.getElementById('panel-slot')!;
let map: MapLibreMap | undefined;
let panel: Panel | undefined;
let popup: Popup | undefined;

// ---- page text ------------------------------------------------------------

function applyPageText(lang: Lang): void {
  document.documentElement.lang = lang;
  document.title = t('pageTitle', lang);
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', t('pageDescription', lang));
  for (const node of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    node.textContent = t(node.dataset.i18n as StringKey, lang);
  }
  for (const node of document.querySelectorAll<HTMLElement>(
    '[data-i18n-label]',
  )) {
    node.setAttribute(
      'aria-label',
      t(node.dataset.i18nLabel as StringKey, lang),
    );
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    '[data-lang]',
  )) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  }
}

// ---- panel ----------------------------------------------------------------

function mountPanel(): void {
  const wasOpen = panelSlot
    .querySelector('.panel')
    ?.classList.contains('is-open');
  panel = renderPanel({
    layers: registry,
    visible: state.visible,
    lang: state.lang,
    theme: state.theme,
    dataDate: manifest.date,
    onToggle: toggleLayer,
  });
  if (wasOpen)
    panel.element.querySelector<HTMLButtonElement>('.sheet-toggle')?.click();
  panelSlot.replaceChildren(panel.element);
  for (const id of state.loaded) {
    if (
      map?.getSource(id) &&
      !map.isSourceLoaded(id) &&
      state.visible.has(id)
    ) {
      panel.setStatus(id, 'loading');
    }
  }
}

function toggleLayer(layerId: string, on: boolean): void {
  if (on) {
    state.visible.add(layerId);
    if (!state.loaded.has(layerId)) {
      state.loaded.add(layerId);
      panel?.setStatus(layerId, 'loading');
    }
  } else {
    state.visible.delete(layerId);
  }
  update();
}

function update(): void {
  map?.setStyle(buildStyle(state), { diff: true });
}

// ---- popups ---------------------------------------------------------------

function showPopup(mapInstance: MapLibreMap, point: { x: number; y: number }) {
  const pad = 6; // a slightly larger hit area for thin lines and fingers
  const features = mapInstance.queryRenderedFeatures(
    [
      [point.x - pad, point.y - pad],
      [point.x + pad, point.y + pad],
    ],
    {
      layers: clickableLayerIds(state).filter((id) => mapInstance.getLayer(id)),
    },
  );
  const feature = pickFeature(features, mapInstance.getZoom());
  popup?.remove();
  if (!feature) return;
  const layer = registry.find((l) => l.id === feature.source) as
    GeoJsonLayer | undefined;
  if (!layer) return;
  const content = popupContent(
    layer,
    feature.properties as Record<string, string>,
    state.lang,
  );
  popup = new Popup({
    maxWidth: '300px',
    closeButton: true,
    focusAfterOpen: true,
  })
    .setLngLat(mapInstance.unproject([point.x, point.y]))
    .setDOMContent(renderPopup(content, state.lang))
    .addTo(mapInstance);
  popup
    .getElement()
    ?.querySelector('.maplibregl-popup-close-button')
    ?.setAttribute('aria-label', t('close', state.lang));
}

// ---- start ----------------------------------------------------------------

function start(): void {
  applyPageText(state.lang);
  mountPanel();

  try {
    map = createMap(
      mapContainer,
      state,
      narrowQuery.matches
        ? { left: 24, bottom: 96 }
        : { left: 360, bottom: 24 },
    );
  } catch {
    mapContainer.classList.add('map--error');
    mapContainer.textContent = t('noWebgl', state.lang);
    return;
  }
  const mapInstance = map;
  mapContainer.setAttribute('aria-label', t('mapLabel', state.lang));

  mapInstance.on('sourcedata', (e) => {
    if (e.isSourceLoaded && state.loaded.has(e.sourceId)) {
      panel?.setStatus(e.sourceId, 'idle');
    }
  });
  mapInstance.on('error', (e) => {
    // MapLibre only logs errors itself when nobody listens, so log here.
    console.error(e.error);
    const sourceId = (e as { sourceId?: string }).sourceId;
    if (sourceId && state.loaded.has(sourceId))
      panel?.setStatus(sourceId, 'error');
  });
  mapInstance.once('idle', () => {
    document.documentElement.dataset.mapReady = 'true';
  });

  mapInstance.on('click', (e) => showPopup(mapInstance, e.point));
  mapInstance.on('mousemove', (e) => {
    const ids = clickableLayerIds(state).filter(
      (id) => id.startsWith('regions-') === false && mapInstance.getLayer(id),
    );
    const hit = mapInstance.queryRenderedFeatures(e.point, { layers: ids });
    mapInstance.getCanvas().style.cursor = hit.length ? 'pointer' : '';
  });

  // For debugging in the console and for the Playwright tests.
  (window as unknown as { alpineMap: MapLibreMap }).alpineMap = mapInstance;
}

function setLang(lang: Lang): void {
  if (lang === state.lang) return;
  state.lang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // not stored; the choice still applies to this visit
  }
  applyPageText(lang);
  popup?.remove();
  mountPanel();
  update();
}

function setTheme(theme: Theme): void {
  state.theme = theme;
  mountPanel();
  update();
}

for (const button of document.querySelectorAll<HTMLButtonElement>(
  '[data-lang]',
)) {
  button.addEventListener('click', () => setLang(button.dataset.lang as Lang));
}
darkQuery.addEventListener('change', (e) =>
  setTheme(e.matches ? 'dark' : 'light'),
);

start();
