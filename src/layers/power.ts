import type { GeoJsonLayer, Lang, Tags } from '../types.ts';
import {
  classColor,
  formatNumber,
  HALO,
  isClass,
  zoomWidth,
} from '../style-helpers.ts';

// Ordinal orange ramp: higher voltage = stronger colour and wider line.
const classes: GeoJsonLayer['classes'] = [
  {
    id: '380',
    label: { en: '380 kV', de: '380 kV' },
    color: { light: '#7f2a06', dark: '#ff9a5c' },
    swatch: 'line',
  },
  {
    id: '220',
    label: { en: '220 kV', de: '220 kV' },
    color: { light: '#b23c09', dark: '#e76624' },
    swatch: 'line',
  },
  {
    id: '110',
    label: { en: '110 kV', de: '110 kV' },
    color: { light: '#d4581a', dark: '#c8561c' },
    swatch: 'line',
  },
  {
    id: 'low',
    label: { en: 'Below 110 kV or unknown', de: 'Unter 110 kV oder unbekannt' },
    color: { light: '#e8844a', dark: '#9a4116' },
    swatch: 'dashed',
  },
  {
    id: 'substation',
    label: { en: 'Substation', de: 'Umspannwerk' },
    color: { light: '#c2410c', dark: '#e76624' },
    swatch: 'circle',
  },
];

function highestVoltage(tags: Tags): number {
  const values = (tags.voltage ?? '')
    .split(';')
    .map((v) => Number(v.trim()))
    .filter(Number.isFinite);
  return values.length ? Math.max(...values) : 0;
}

export function formatVoltage(value: string, lang: Lang): string {
  return value
    .split(';')
    .map((v) => formatNumber(String(Number(v) / 1000), lang, 'kV'))
    .join(', ');
}

const lineWidth = (factor: number) =>
  [
    'match',
    ['get', 'class'],
    '380',
    2.6 * factor,
    '220',
    2 * factor,
    '110',
    1.5 * factor,
    1 * factor,
  ] as never;

export const power: GeoJsonLayer = {
  id: 'power',
  label: { en: 'Power grid', de: 'Stromnetz' },
  defaultVisible: true,
  source: { kind: 'geojson' },
  snapshot: {
    query: `
      way["power"="line"](area.salzburg);
      nwr["power"="substation"]["substation"!="minor_distribution"](area.salzburg);
    `,
    keepTags: [
      'name',
      'operator',
      'voltage',
      'circuits',
      'cables',
      'ref',
      'substation',
    ],
    simplifyTolerance: 0.00005,
    areasAsPoints: true,
  },
  classify(tags) {
    if (tags.power === 'substation') {
      // Local transformer kiosks are the distribution level, like minor_line.
      return tags.substation === 'minor_distribution' ? null : 'substation';
    }
    if (tags.power !== 'line') return null;
    const kv = highestVoltage(tags) / 1000;
    if (kv >= 380) return '380';
    if (kv >= 220) return '220';
    if (kv >= 110) return '110';
    return 'low';
  },
  classes,
  style: (theme) => [
    {
      id: 'lines-low',
      type: 'line',
      filter: isClass('low'),
      layout: { 'line-cap': 'butt' },
      paint: {
        'line-color': classColor(classes, theme),
        'line-width': zoomWidth(lineWidth(0.7), lineWidth(1.8)),
        'line-dasharray': [3, 2],
      },
    },
    {
      id: 'lines-casing',
      type: 'line',
      filter: isClass('380', '220', '110'),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': HALO[theme],
        'line-opacity': 0.8,
        'line-width': zoomWidth(lineWidth(1.6), lineWidth(3.2)),
      },
    },
    {
      id: 'lines',
      type: 'line',
      filter: isClass('380', '220', '110'),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': classColor(classes, theme),
        'line-width': zoomWidth(lineWidth(0.7), lineWidth(1.8)),
      },
    },
    {
      id: 'substations',
      type: 'circle',
      filter: isClass('substation'),
      minzoom: 8,
      paint: {
        'circle-color': classColor(classes, theme),
        'circle-radius': zoomWidth(2.5, 6),
        'circle-stroke-color': HALO[theme],
        'circle-stroke-width': 1.5,
      },
    },
  ],
  popup: {
    fields: [
      {
        key: 'voltage',
        label: { en: 'Voltage', de: 'Spannung' },
        format: formatVoltage,
      },
      { key: 'operator', label: { en: 'Operator', de: 'Betreiber' } },
      { key: 'circuits', label: { en: 'Circuits', de: 'Stromkreise' } },
      { key: 'ref', label: { en: 'Reference', de: 'Kennung' } },
      {
        key: 'substation',
        label: { en: 'Substation type', de: 'Art des Umspannwerks' },
      },
    ],
  },
};
