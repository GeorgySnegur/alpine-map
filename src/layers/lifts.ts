import type { GeoJsonLayer, Lang } from '../types.ts';
import {
  classColor,
  FONT_REGULAR,
  formatNumber,
  HALO,
  isClass,
  zoomWidth,
} from '../style-helpers.ts';

// One plum hue for all lifts; the type is shown by line pattern and width, so
// it does not depend on telling colours apart.
const PLUM = { light: '#a8478a', dark: '#d66aae' };

const classes: GeoJsonLayer['classes'] = [
  {
    id: 'cable_car',
    label: { en: 'Cable car', de: 'Pendelbahn' },
    color: PLUM,
    swatch: 'line',
  },
  {
    id: 'gondola',
    label: { en: 'Gondola', de: 'Gondelbahn' },
    color: PLUM,
    swatch: 'line',
  },
  {
    id: 'chair_lift',
    label: { en: 'Chair lift', de: 'Sessellift' },
    color: PLUM,
    swatch: 'dashed',
  },
  {
    id: 'drag_lift',
    label: { en: 'Drag lift', de: 'Schlepplift' },
    color: PLUM,
    swatch: 'dotted',
  },
];

const LIFT_TYPE: Record<string, Record<Lang, string>> = {
  cable_car: { en: 'Cable car', de: 'Pendelbahn' },
  gondola: { en: 'Gondola', de: 'Gondelbahn' },
  mixed_lift: { en: 'Combined lift', de: 'Kombibahn' },
  chair_lift: { en: 'Chair lift', de: 'Sessellift' },
  drag_lift: { en: 'Drag lift', de: 'Schlepplift' },
  't-bar': { en: 'T-bar', de: 'Bügellift' },
  'j-bar': { en: 'J-bar', de: 'Einerbügellift' },
  platter: { en: 'Platter lift', de: 'Tellerlift' },
  rope_tow: { en: 'Rope tow', de: 'Seillift' },
  magic_carpet: { en: 'Magic carpet', de: 'Förderband' },
};

const DRAG = [
  'drag_lift',
  't-bar',
  'j-bar',
  'platter',
  'rope_tow',
  'magic_carpet',
];

export const lifts: GeoJsonLayer = {
  id: 'lifts',
  label: { en: 'Ski lifts', de: 'Seilbahnen und Lifte' },
  defaultVisible: false,
  source: { kind: 'geojson' },
  snapshot: {
    query: `
      way["aerialway"](area.salzburg);
    `,
    keepTags: [
      'name',
      'aerialway',
      'aerialway:capacity',
      'aerialway:occupancy',
      'aerialway:duration',
      'operator',
    ],
    simplifyTolerance: 0.00002,
  },
  classify(tags) {
    const type = tags.aerialway ?? '';
    if (type === 'cable_car') return 'cable_car';
    if (type === 'gondola' || type === 'mixed_lift') return 'gondola';
    if (type === 'chair_lift') return 'chair_lift';
    if (DRAG.includes(type)) return 'drag_lift';
    return null;
  },
  classes,
  style: (theme) => [
    {
      id: 'casing',
      type: 'line',
      paint: {
        'line-color': HALO[theme],
        'line-opacity': 0.8,
        'line-width': zoomWidth(2, 5),
      },
    },
    {
      id: 'cabins',
      type: 'line',
      filter: isClass('cable_car', 'gondola'),
      paint: {
        'line-color': classColor(classes, theme),
        'line-width': [
          'interpolate',
          ['linear'],
          ['zoom'],
          7,
          ['match', ['get', 'class'], 'cable_car', 1.4, 1],
          14,
          ['match', ['get', 'class'], 'cable_car', 3.5, 2.5],
        ],
      },
    },
    {
      id: 'chairs',
      type: 'line',
      filter: isClass('chair_lift'),
      paint: {
        'line-color': classColor(classes, theme),
        'line-width': zoomWidth(1, 2.5),
        'line-dasharray': [2, 1],
      },
    },
    {
      id: 'drags',
      type: 'line',
      filter: isClass('drag_lift'),
      layout: { 'line-cap': 'round' },
      paint: {
        'line-color': classColor(classes, theme),
        'line-width': zoomWidth(1, 2.5),
        'line-dasharray': [0.1, 2],
      },
    },
    {
      id: 'labels',
      type: 'symbol',
      minzoom: 12,
      filter: ['has', 'name'],
      layout: {
        'symbol-placement': 'line',
        'text-field': ['get', 'name'],
        'text-font': FONT_REGULAR,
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
    fields: [
      {
        key: 'aerialway',
        label: { en: 'Type', de: 'Typ' },
        format: (v, lang) => LIFT_TYPE[v]?.[lang] ?? v,
      },
      {
        key: 'aerialway:capacity',
        label: { en: 'Capacity', de: 'Förderleistung' },
        format: (v, lang) =>
          formatNumber(v, lang, lang === 'de' ? 'Personen/h' : 'people/h'),
      },
      {
        key: 'aerialway:occupancy',
        label: { en: 'Seats per carrier', de: 'Plätze pro Fahrzeug' },
      },
      {
        key: 'aerialway:duration',
        label: { en: 'Ride time', de: 'Fahrzeit' },
        format: (v, lang) => formatNumber(v, lang, 'min'),
      },
      { key: 'operator', label: { en: 'Operator', de: 'Betreiber' } },
    ],
  },
};
