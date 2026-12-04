import type { GeoJsonLayer } from '../types.ts';
import { formatNumber, isClass, zoomWidth } from '../style-helpers.ts';

// Neutral greys: boundaries frame the other layers and should stay quiet.
const classes: GeoJsonLayer['classes'] = [
  {
    id: 'state',
    label: { en: 'State (Land Salzburg)', de: 'Bundesland Salzburg' },
    color: { light: '#6e6e6e', dark: '#8f8f8f' },
    swatch: 'boundary',
  },
  {
    id: 'district',
    label: { en: 'District', de: 'Bezirk' },
    color: { light: '#858585', dark: '#717171' },
    swatch: 'dashed',
  },
  {
    id: 'municipality',
    label: { en: 'Municipality', de: 'Gemeinde' },
    color: { light: '#a6a6a6', dark: '#525252' },
    swatch: 'line',
  },
];

const LEVELS: Record<string, string> = {
  '4': 'state',
  '6': 'district',
  '8': 'municipality',
};

const color = (id: string, theme: 'light' | 'dark') =>
  classes.find((c) => c.id === id)!.color[theme];

export const regions: GeoJsonLayer = {
  id: 'regions',
  label: { en: 'Administrative regions', de: 'Verwaltungsgrenzen' },
  defaultVisible: true,
  source: { kind: 'geojson' },
  snapshot: {
    // `pivot` returns the state relation behind the area itself. Districts and
    // municipalities in Salzburg have an Austrian municipality code (GKZ) starting with 5.
    query: `
      rel(pivot.salzburg);
      rel["boundary"="administrative"]["admin_level"~"^(6|8)$"]["ref:at:gkz"~"^5"](area.salzburg);
    `,
    keepTags: ['name', 'admin_level', 'population', 'ref:at:gkz', 'wikipedia'],
    simplifyTolerance: 0.0002,
  },
  classify(tags) {
    if (tags.boundary !== 'administrative') return null;
    return LEVELS[tags.admin_level ?? ''] ?? null;
  },
  classes,
  style: (theme) => [
    {
      // Invisible fill so a click anywhere inside a region can open its popup.
      id: 'fill',
      type: 'fill',
      paint: { 'fill-color': 'rgba(0, 0, 0, 0)' },
    },
    {
      id: 'municipalities',
      type: 'line',
      filter: isClass('municipality'),
      minzoom: 9,
      paint: {
        'line-color': color('municipality', theme),
        'line-width': zoomWidth(0.5, 1.2),
      },
    },
    {
      id: 'districts',
      type: 'line',
      filter: isClass('district'),
      paint: {
        'line-color': color('district', theme),
        'line-width': zoomWidth(1, 2),
        'line-dasharray': [4, 2],
      },
    },
    {
      id: 'state',
      type: 'line',
      filter: isClass('state'),
      paint: {
        'line-color': color('state', theme),
        'line-width': zoomWidth(1.6, 3),
      },
    },
  ],
  popup: {
    fields: [
      {
        key: 'admin_level',
        label: { en: 'Level', de: 'Ebene' },
        format: (v, lang) => {
          const cls = classes.find((c) => c.id === LEVELS[v]);
          return cls ? cls.label[lang] : v;
        },
      },
      {
        key: 'population',
        label: { en: 'Population', de: 'Einwohner' },
        format: (v, lang) => formatNumber(v, lang),
      },
      {
        key: 'ref:at:gkz',
        label: { en: 'Municipality code', de: 'Gemeindekennziffer' },
      },
    ],
  },
};
