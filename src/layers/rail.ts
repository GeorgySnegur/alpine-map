import type { GeoJsonLayer, Lang } from '../types.ts';
import {
  FONT_MEDIUM,
  formatNumber,
  HALO,
  INK,
  isClass,
  zoomWidth,
} from '../style-helpers.ts';

// Rail uses neutral ink, like classic railway maps, so it never competes with the
// coloured layers. Types differ by pattern, not by hue.
const classes: GeoJsonLayer['classes'] = [
  {
    id: 'rail',
    label: { en: 'Railway', de: 'Eisenbahn' },
    color: INK,
    swatch: 'rail',
  },
  {
    id: 'narrow_gauge',
    label: { en: 'Narrow gauge', de: 'Schmalspurbahn' },
    color: INK,
    swatch: 'dashed',
  },
  {
    id: 'station',
    label: { en: 'Station or halt', de: 'Bahnhof oder Haltestelle' },
    color: INK,
    swatch: 'circle',
  },
];

const RAIL_TYPE: Record<string, Record<Lang, string>> = {
  rail: { en: 'Railway', de: 'Eisenbahn' },
  narrow_gauge: { en: 'Narrow gauge railway', de: 'Schmalspurbahn' },
  station: { en: 'Station', de: 'Bahnhof' },
  halt: { en: 'Halt', de: 'Haltestelle' },
};

const ELECTRIFIED: Record<string, Record<Lang, string>> = {
  contact_line: { en: 'Overhead line', de: 'Oberleitung' },
  rail: { en: 'Third rail', de: 'Stromschiene' },
  yes: { en: 'Yes', de: 'Ja' },
  no: { en: 'No', de: 'Nein' },
};

export const rail: GeoJsonLayer = {
  id: 'rail',
  label: { en: 'Rail and stations', de: 'Bahn und Bahnhöfe' },
  defaultVisible: false,
  source: { kind: 'geojson' },
  snapshot: {
    query: `
      way["railway"~"^(rail|narrow_gauge)$"][!"service"](area.salzburg);
      node["railway"~"^(station|halt)$"](area.salzburg);
    `,
    keepTags: [
      'name',
      'railway',
      'operator',
      'electrified',
      'voltage',
      'gauge',
      'maxspeed',
      'usage',
    ],
    simplifyTolerance: 0.00003,
  },
  classify(tags) {
    if (tags.service) return null;
    switch (tags.railway) {
      case 'rail':
        return 'rail';
      case 'narrow_gauge':
        return 'narrow_gauge';
      case 'station':
      case 'halt':
        return 'station';
      default:
        return null;
    }
  },
  classes,
  style: (theme) => [
    {
      id: 'rail',
      type: 'line',
      filter: isClass('rail'),
      paint: { 'line-color': INK[theme], 'line-width': zoomWidth(1.6, 4) },
    },
    {
      // White dashes inside the ink line: the classic railway pattern.
      id: 'rail-ties',
      type: 'line',
      filter: isClass('rail'),
      minzoom: 9,
      paint: {
        'line-color': HALO[theme],
        'line-width': zoomWidth(0.6, 2),
        'line-dasharray': [3, 3],
      },
    },
    {
      id: 'narrow-gauge',
      type: 'line',
      filter: isClass('narrow_gauge'),
      paint: {
        'line-color': INK[theme],
        'line-width': zoomWidth(1.2, 3),
        'line-dasharray': [2, 1],
      },
    },
    {
      id: 'stations',
      type: 'circle',
      filter: isClass('station'),
      minzoom: 9,
      paint: {
        'circle-color': HALO[theme],
        'circle-radius': zoomWidth(2.5, 6),
        'circle-stroke-color': INK[theme],
        'circle-stroke-width': 2,
      },
    },
    {
      id: 'station-labels',
      type: 'symbol',
      filter: isClass('station'),
      minzoom: 11,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': FONT_MEDIUM,
        'text-size': 11,
        'text-offset': [0, 1.1],
        'text-anchor': 'top',
      },
      paint: {
        'text-color': INK[theme],
        'text-halo-color': HALO[theme],
        'text-halo-width': 1.5,
      },
    },
  ],
  popup: {
    fields: [
      {
        key: 'railway',
        label: { en: 'Type', de: 'Typ' },
        format: (v, lang) => RAIL_TYPE[v]?.[lang] ?? v,
      },
      { key: 'operator', label: { en: 'Operator', de: 'Betreiber' } },
      {
        key: 'electrified',
        label: { en: 'Electrified', de: 'Elektrifiziert' },
        format: (v, lang) => ELECTRIFIED[v]?.[lang] ?? v,
      },
      {
        key: 'gauge',
        label: { en: 'Gauge', de: 'Spurweite' },
        format: (v, lang) => formatNumber(v, lang, 'mm'),
      },
      {
        key: 'maxspeed',
        label: { en: 'Speed limit', de: 'Höchstgeschwindigkeit' },
        format: (v, lang) => formatNumber(v, lang, 'km/h'),
      },
    ],
  },
};
