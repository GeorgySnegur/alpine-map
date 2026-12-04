// Turns a raw Overpass response into the small GeoJSON file the browser loads.
// Steps: OSM to GeoJSON, classify, keep only the needed tags, simplify, round.
import osmtogeojson from 'osmtogeojson';
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';
import { simplify } from './simplify.ts';

export type Tags = Record<string, string>;

export interface SnapshotOptions {
  /** Returns the style class of a feature, or null to drop it. */
  classify: (tags: Tags) => string | null;
  /** OSM tags to keep in the output (for popups). Everything else is dropped. */
  keepTags: readonly string[];
  /** Douglas-Peucker tolerance in degrees. 0 or missing means no simplification. */
  simplifyTolerance?: number;
  /** Replace polygons with one point in their middle (bounding box centre). */
  areasAsPoints?: boolean;
}

export interface SnapshotProperties {
  osm: string;
  class: string;
  [tag: string]: string;
}

export type SnapshotCollection = FeatureCollection<
  Geometry,
  SnapshotProperties
>;

const DECIMALS = 5; // about 1 m

export function toSnapshot(
  overpassJson: unknown,
  options: SnapshotOptions,
): SnapshotCollection {
  const raw = osmtogeojson(overpassJson as never) as FeatureCollection;
  const features: Feature<Geometry, SnapshotProperties>[] = [];

  for (const feature of raw.features) {
    const tags = readTags(feature);
    const cls = options.classify(tags);
    if (cls === null) continue;

    let geometry = feature.geometry;
    if (options.areasAsPoints && isArea(geometry)) {
      geometry = { type: 'Point', coordinates: bboxCentre(geometry) };
    }
    geometry = mapRings(geometry, (ring, closed) =>
      roundRing(simplifyRing(ring, options.simplifyTolerance ?? 0, closed)),
    );

    const properties: SnapshotProperties = {
      osm: String(feature.id),
      class: cls,
    };
    for (const key of options.keepTags) {
      const value = tags[key];
      if (value !== undefined) properties[key] = value;
    }

    features.push({ type: 'Feature', geometry, properties });
  }

  return { type: 'FeatureCollection', features };
}

function readTags(feature: Feature): Tags {
  // osmtogeojson 3 puts tags flat on properties, next to its own `id` and
  // `@`-prefixed meta keys (e.g. `@relations`).
  const tags: Tags = {};
  for (const [key, value] of Object.entries(feature.properties ?? {})) {
    if (key === 'id' || key.startsWith('@')) continue;
    if (typeof value === 'string') tags[key] = value;
  }
  return tags;
}

function isArea(geometry: Geometry): boolean {
  return geometry.type === 'Polygon' || geometry.type === 'MultiPolygon';
}

function bboxCentre(geometry: Geometry): Position {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  mapRings(geometry, (ring) => {
    for (const [x = 0, y = 0] of ring) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    return ring;
  });
  return [round((minX + maxX) / 2), round((minY + maxY) / 2)];
}

/** Applies fn to every coordinate list in a geometry. Points count as a ring of one. */
function mapRings(
  geometry: Geometry,
  fn: (ring: Position[], closed: boolean) => Position[],
): Geometry {
  switch (geometry.type) {
    case 'Point':
      return {
        ...geometry,
        coordinates: fn([geometry.coordinates], false)[0]!,
      };
    case 'MultiPoint':
      return { ...geometry, coordinates: fn(geometry.coordinates, false) };
    case 'LineString':
      return { ...geometry, coordinates: fn(geometry.coordinates, false) };
    case 'MultiLineString':
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((l) => fn(l, false)),
      };
    case 'Polygon':
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((r) => fn(r, true)),
      };
    case 'MultiPolygon':
      return {
        ...geometry,
        coordinates: geometry.coordinates.map((p) => p.map((r) => fn(r, true))),
      };
    case 'GeometryCollection':
      return {
        ...geometry,
        geometries: geometry.geometries.map((g) => mapRings(g, fn)),
      };
  }
}

function simplifyRing(
  ring: Position[],
  tolerance: number,
  closed: boolean,
): Position[] {
  if (tolerance <= 0 || ring.length < 3) return ring;
  const out = simplify(ring, tolerance);
  // A polygon ring needs at least 4 positions (first = last) to stay valid.
  return closed && out.length < 4 ? ring : out;
}

function roundRing(ring: Position[]): Position[] {
  const out: Position[] = [];
  for (const position of ring) {
    const rounded = position.slice(0, 2).map(round);
    const prev = out[out.length - 1];
    // Rounding can make neighbours identical; drop the duplicate.
    if (prev && prev[0] === rounded[0] && prev[1] === rounded[1]) continue;
    out.push(rounded);
  }
  return out;
}

function round(value: number): number {
  const factor = 10 ** DECIMALS;
  return Math.round(value * factor) / factor;
}
