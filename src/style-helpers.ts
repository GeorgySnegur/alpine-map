// Small helpers shared by the layer files.
import type { ExpressionSpecification } from 'maplibre-gl';
import type { Lang, LayerClass, Theme } from './types.ts';

/** Fonts that exist in public/basemap/fonts (self-hosted glyphs). */
export const FONT_REGULAR = ['Noto Sans Regular'];
export const FONT_MEDIUM = ['Noto Sans Medium'];

/** Neutral ink for rail and labels, and the halo drawn around lines and text. */
export const INK: Record<Theme, string> = { light: '#262626', dark: '#e6e6e6' };
export const HALO: Record<Theme, string> = {
  light: '#ffffff',
  dark: '#141414',
};

/** A `match` expression that picks each feature's colour from its class. */
export function classColor(
  classes: LayerClass[],
  theme: Theme,
): ExpressionSpecification {
  const pairs = classes.flatMap((c) => [c.id, c.color[theme]]);
  return ['match', ['get', 'class'], ...pairs, INK[theme]] as never;
}

/** Line width that grows with zoom: `low` at zoom 7, `high` at zoom 14. */
export function zoomWidth(
  low: number | ExpressionSpecification,
  high: number | ExpressionSpecification,
): ExpressionSpecification {
  return ['interpolate', ['linear'], ['zoom'], 7, low, 14, high];
}

export function isClass(...ids: string[]): ExpressionSpecification {
  return ['in', ['get', 'class'], ['literal', ids]];
}

const YES: Record<Lang, string> = { en: 'yes', de: 'ja' };
const NO: Record<Lang, string> = { en: 'no', de: 'nein' };

export function formatYesNo(value: string, lang: Lang): string {
  if (value === 'yes') return YES[lang];
  if (value === 'no') return NO[lang];
  return value;
}

export function formatNumber(value: string, lang: Lang, unit = ''): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  const text = n.toLocaleString(lang === 'de' ? 'de-AT' : 'en-GB');
  return unit ? `${text} ${unit}` : text;
}
