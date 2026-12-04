import type { GeoJsonLayer, Lang } from '../types.ts';
import {
  classColor,
  FONT_MEDIUM,
  formatNumber,
  formatYesNo,
  HALO,
  zoomWidth,
} from '../style-helpers.ts';

// Ordinal blue ramp (the site accent family): bigger road = stronger, wider.
const classes: GeoJsonLayer['classes'] = [
  {
    id: 'motorway',
    label: { en: 'Motorway', de: 'Autobahn' },
    color: { light: '#0f4a96', dark: '#7ab5f5' },
    swatch: 'line',
  },
  {
    id: 'trunk',
    label: { en: 'Expressway / trunk road', de: 'Schnellstraße' },
    color: { light: '#1b64be', dark: '#338ced' },
    swatch: 'line',
  },
  {
    id: 'primary',
    label: { en: 'Main road', de: 'Hauptstraße' },
    color: { light: '#3f7fd0', dark: '#2a74cf' },
    swatch: 'line',
  },
];

const ROAD_TYPE: Record<string, Record<Lang, string>> = {
  motorway: { en: 'Motorway', de: 'Autobahn' },
  motorway_link: { en: 'Motorway ramp', de: 'Autobahnauffahrt' },
  trunk: { en: 'Trunk road', de: 'Schnellstraße' },
  trunk_link: { en: 'Trunk road ramp', de: 'Schnellstraßenauffahrt' },
  primary: { en: 'Main road', de: 'Hauptstraße' },
  primary_link: { en: 'Main road link', de: 'Hauptstraßenzufahrt' },
};

const baseWidth = (factor: number) =>
  [
    '*',
    [
      'match',
      ['get', 'class'],
      'motorway',
      2 * factor,
      'trunk',
      1.6 * factor,
      1.2 * factor,
    ],
    ['case', ['in', '_link', ['get', 'highway']], 0.6, 1],
  ] as never;

export const roads: GeoJsonLayer = {
  id: 'roads',
  label: { en: 'Major roads', de: 'Hauptverkehrsstraßen' },
  defaultVisible: true,
  source: { kind: 'geojson' },
  snapshot: {
    query: `
      way["highway"~"^(motorway|trunk|primary)(_link)?$"](area.salzburg);
    `,
    keepTags: [
      'name',
      'ref',
      'int_ref',
      'highway',
      'maxspeed',
      'lanes',
      'operator',
      'tunnel',
      'bridge',
    ],
    simplifyTolerance: 0.00005,
  },
  classify(tags) {
    const match = /^(motorway|trunk|primary)(_link)?$/.exec(tags.highway ?? '');
    return match ? match[1]! : null;
  },
  classes,
  style: (theme) => [
    {
      id: 'casing',
      type: 'line',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': HALO[theme],
        'line-opacity': 0.8,
        'line-width': zoomWidth(baseWidth(1.6), baseWidth(4.2)),
      },
    },
    {
      id: 'lines',
      type: 'line',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': classColor(classes, theme),
        'line-width': zoomWidth(baseWidth(0.8), baseWidth(3)),
      },
    },
    {
      id: 'labels',
      type: 'symbol',
      minzoom: 9,
      filter: ['has', 'ref'],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 400,
        'text-field': ['get', 'ref'],
        'text-font': FONT_MEDIUM,
        'text-size': 11,
      },
      paint: {
        'text-color': classColor(classes, theme),
        'text-halo-color': HALO[theme],
        'text-halo-width': 1.5,
      },
    },
  ],
  popup: {
    title: (tags) =>
      [tags.ref, tags.name].filter(Boolean).join(' ') || undefined,
    fields: [
      {
        key: 'highway',
        label: { en: 'Type', de: 'Typ' },
        format: (v, lang) => ROAD_TYPE[v]?.[lang] ?? v,
      },
      { key: 'int_ref', label: { en: 'European route', de: 'Europastraße' } },
      { key: 'operator', label: { en: 'Operator', de: 'Betreiber' } },
      {
        key: 'maxspeed',
        label: { en: 'Speed limit', de: 'Höchstgeschwindigkeit' },
        format: (v, lang) => formatNumber(v, lang, 'km/h'),
      },
      { key: 'lanes', label: { en: 'Lanes', de: 'Fahrstreifen' } },
      {
        key: 'tunnel',
        label: { en: 'Tunnel', de: 'Tunnel' },
        format: formatYesNo,
      },
      {
        key: 'bridge',
        label: { en: 'Bridge', de: 'Brücke' },
        format: formatYesNo,
      },
    ],
  },
};
