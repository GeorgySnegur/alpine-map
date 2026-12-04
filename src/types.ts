// The layer contract. Every file in src/layers/ exports one LayerDefinition.
import type { LayerSpecification } from 'maplibre-gl';

export type Lang = 'en' | 'de';
export type Localized = Record<Lang, string>;
export type Theme = 'light' | 'dark';
export type Tags = Record<string, string>;

/** One style class of a layer: one legend row and one colour per theme. */
export interface LayerClass {
  id: string;
  label: Localized;
  color: Record<Theme, string>;
  /** How the legend draws this class. Mirrors the map style (dashes, circles). */
  swatch: 'line' | 'dashed' | 'dotted' | 'rail' | 'circle' | 'boundary';
}

type WithoutSource<T> = T extends unknown
  ? Omit<T, 'source' | 'source-layer'>
  : never;

/** A MapLibre style layer without its source. `id` is a suffix: "power-lines" becomes "power" + "-lines". */
export type StyleLayer = WithoutSource<
  Exclude<LayerSpecification, { type: 'background' }>
>;

export interface PopupField {
  /** OSM tag to show. */
  key: string;
  label: Localized;
  /** Turns the raw tag value into readable text, e.g. "110000" -> "110 kV". */
  format?: (value: string, lang: Lang) => string;
}

/** How `npm run fetch-data` builds the GeoJSON snapshot for a layer. */
export interface SnapshotSpec {
  /** Overpass QL statements, run inside the Land Salzburg area `.salzburg`. */
  query: string;
  /** OSM tags to keep in the snapshot. Popup fields and labels need them. */
  keepTags: string[];
  /** Douglas-Peucker tolerance in degrees (0.00005 is about 4-5 m). */
  simplifyTolerance: number;
  /** Store mapped areas (e.g. substations) as a single point. */
  areasAsPoints?: boolean;
}

interface BaseLayer {
  id: string;
  label: Localized;
  defaultVisible: boolean;
  classes: LayerClass[];
  style: (theme: Theme) => StyleLayer[];
}

/** A layer drawn from a committed OSM snapshot in public/data/. */
export interface GeoJsonLayer extends BaseLayer {
  source: { kind: 'geojson' };
  snapshot: SnapshotSpec;
  /** Returns the class id of a feature from its OSM tags, or null to drop it. */
  classify: (tags: Tags) => string | null;
  popup: {
    /** Popup heading. Defaults to the `name` tag, then the class label. */
    title?: (tags: Tags, lang: Lang) => string | undefined;
    fields: PopupField[];
  };
}

/**
 * Room to grow without changing the registry or the map code:
 * - `vector`: a self-hosted PMTiles file, for layers too big for GeoJSON.
 * - `raster-dem`: elevation tiles for hillshade or 3D terrain (`map.setTerrain`).
 */
export interface TileLayer extends BaseLayer {
  source:
    | { kind: 'vector'; url: string; sourceLayer: string }
    | {
        kind: 'raster-dem';
        url: string;
        encoding: 'terrarium' | 'mapbox';
        terrain?: { exaggeration: number };
      };
}

export type LayerDefinition = GeoJsonLayer | TileLayer;
