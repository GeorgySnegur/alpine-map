// UI strings in English and German. Layer texts live in the layer files.
import type { Lang } from './types.ts';

// Same key as the portfolio site (same origin), so the language choice carries over.
export const STORAGE_KEY = 'lang';

const STRINGS = {
  pageTitle: {
    en: 'Alpine Infrastructure Map - Georgy Snegur',
    de: 'Alpine Infrastrukturkarte - Georgy Snegur',
  },
  pageDescription: {
    en: 'Interactive map of power lines, major roads, railways and ski lifts in Land Salzburg, built with MapLibre GL JS and OpenStreetMap data.',
    de: 'Interaktive Karte von Stromleitungen, Hauptstraßen, Bahnstrecken und Liften im Land Salzburg, gebaut mit MapLibre GL JS und OpenStreetMap-Daten.',
  },
  title: { en: 'Alpine Infrastructure Map', de: 'Alpine Infrastrukturkarte' },
  subtitle: {
    en: 'Critical infrastructure in Land Salzburg',
    de: 'Kritische Infrastruktur im Land Salzburg',
  },
  back: { en: 'Georgy Snegur', de: 'Georgy Snegur' },
  backLabel: {
    en: 'Back to the portfolio of Georgy Snegur',
    de: 'Zurück zum Portfolio von Georgy Snegur',
  },
  sourceCode: { en: 'Source code', de: 'Quellcode' },
  langGroup: { en: 'Language', de: 'Sprache' },
  layers: { en: 'Layers', de: 'Ebenen' },
  showLayers: { en: 'Show layers', de: 'Ebenen anzeigen' },
  hideLayers: { en: 'Hide layers', de: 'Ebenen ausblenden' },
  dataAsOf: { en: 'OSM data as of', de: 'OSM-Daten vom' },
  loading: { en: 'Loading…', de: 'Wird geladen…' },
  loadError: {
    en: 'Could not load this layer.',
    de: 'Diese Ebene konnte nicht geladen werden.',
  },
  openOsm: { en: 'View on OpenStreetMap', de: 'Auf OpenStreetMap ansehen' },
  close: { en: 'Close', de: 'Schließen' },
  mapLabel: {
    en: 'Map of infrastructure in Land Salzburg',
    de: 'Karte der Infrastruktur im Land Salzburg',
  },
  noWebgl: {
    en: 'This map needs WebGL, which your browser does not support or has turned off.',
    de: 'Diese Karte braucht WebGL. Dein Browser unterstützt es nicht oder hat es ausgeschaltet.',
  },
} satisfies Record<string, Record<Lang, string>>;

export type StringKey = keyof typeof STRINGS;

export function t(key: StringKey, lang: Lang): string {
  return STRINGS[key][lang];
}

export function detectLang(
  stored: string | null,
  browserLanguages: readonly string[],
): Lang {
  if (stored === 'en' || stored === 'de') return stored;
  for (const tag of browserLanguages) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'de') return 'de';
    if (base === 'en') return 'en';
  }
  return 'en';
}
