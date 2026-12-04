import { describe, expect, it } from 'vitest';
import { toSnapshot } from './snapshot.ts';

// A tiny Overpass response: one 110 kV line (way) with three nodes.
const overpassLine = {
  elements: [
    { type: 'node', id: 1, lat: 47.8000001, lon: 13.0400004 },
    { type: 'node', id: 2, lat: 47.8100002, lon: 13.0500005 },
    { type: 'node', id: 3, lat: 47.8200003, lon: 13.0600006 },
    {
      type: 'way',
      id: 100,
      nodes: [1, 2, 3],
      tags: {
        power: 'line',
        voltage: '110000',
        operator: 'Salzburg Netz GmbH',
        source: 'survey',
      },
    },
  ],
};

const keepAll = { classify: () => 'any', keepTags: ['voltage', 'operator'] };

describe('toSnapshot', () => {
  it('turns an Overpass way into a GeoJSON LineString with an OSM id', () => {
    const fc = toSnapshot(overpassLine, keepAll);

    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features).toHaveLength(1);
    const [feature] = fc.features;
    expect(feature?.geometry.type).toBe('LineString');
    expect(feature?.properties.osm).toBe('way/100');
  });

  it('keeps only the listed tags plus the class', () => {
    const fc = toSnapshot(overpassLine, {
      classify: () => '110',
      keepTags: ['voltage', 'operator'],
    });

    expect(fc.features[0]?.properties).toEqual({
      osm: 'way/100',
      class: '110',
      voltage: '110000',
      operator: 'Salzburg Netz GmbH',
    });
  });

  it('rounds coordinates to 5 decimals', () => {
    const fc = toSnapshot(overpassLine, keepAll);
    const geometry = fc.features[0]?.geometry;

    expect(geometry).toEqual({
      type: 'LineString',
      coordinates: [
        [13.04, 47.8],
        [13.05, 47.81],
        [13.06, 47.82],
      ],
    });
  });

  it('drops features the layer does not classify', () => {
    const fc = toSnapshot(overpassLine, { classify: () => null, keepTags: [] });

    expect(fc.features).toHaveLength(0);
  });

  it('passes all OSM tags to classify', () => {
    const seen: Record<string, string>[] = [];
    toSnapshot(overpassLine, {
      classify: (tags) => {
        seen.push(tags);
        return 'x';
      },
      keepTags: [],
    });

    expect(seen[0]?.voltage).toBe('110000');
    expect(seen[0]?.source).toBe('survey');
  });

  it('removes points that add no shape when a tolerance is given', () => {
    // A straight line with a midpoint 1 m off the line: the midpoint goes.
    const straight = {
      elements: [
        { type: 'node', id: 1, lat: 47.8, lon: 13.0 },
        { type: 'node', id: 2, lat: 47.80001, lon: 13.05 },
        { type: 'node', id: 3, lat: 47.8, lon: 13.1 },
        { type: 'way', id: 7, nodes: [1, 2, 3], tags: { power: 'line' } },
      ],
    };

    const fc = toSnapshot(straight, { ...keepAll, simplifyTolerance: 0.0001 });

    expect(fc.features[0]?.geometry).toEqual({
      type: 'LineString',
      coordinates: [
        [13.0, 47.8],
        [13.1, 47.8],
      ],
    });
  });

  it('keeps corners that are larger than the tolerance', () => {
    const corner = {
      elements: [
        { type: 'node', id: 1, lat: 47.8, lon: 13.0 },
        { type: 'node', id: 2, lat: 47.9, lon: 13.05 },
        { type: 'node', id: 3, lat: 47.8, lon: 13.1 },
        { type: 'way', id: 7, nodes: [1, 2, 3], tags: { power: 'line' } },
      ],
    };

    const fc = toSnapshot(corner, { ...keepAll, simplifyTolerance: 0.0001 });

    expect(fc.features[0]?.geometry).toMatchObject({
      coordinates: [
        [13.0, 47.8],
        [13.05, 47.9],
        [13.1, 47.8],
      ],
    });
  });

  it('can turn mapped areas into a single point (e.g. substations)', () => {
    const area = {
      elements: [
        { type: 'node', id: 1, lat: 47.0, lon: 13.0 },
        { type: 'node', id: 2, lat: 47.0, lon: 13.002 },
        { type: 'node', id: 3, lat: 47.002, lon: 13.002 },
        { type: 'node', id: 4, lat: 47.002, lon: 13.0 },
        {
          type: 'way',
          id: 9,
          nodes: [1, 2, 3, 4, 1],
          tags: { power: 'substation', name: 'UW Test' },
        },
      ],
    };

    const fc = toSnapshot(area, {
      classify: () => 'substation',
      keepTags: ['name'],
      areasAsPoints: true,
    });

    expect(fc.features[0]?.geometry).toEqual({
      type: 'Point',
      coordinates: [13.001, 47.001],
    });
  });

  it('keeps tagged nodes as points', () => {
    const station = {
      elements: [
        {
          type: 'node',
          id: 5,
          lat: 47.81296,
          lon: 13.04565,
          tags: { railway: 'station', name: 'Salzburg Hauptbahnhof' },
        },
      ],
    };

    const fc = toSnapshot(station, {
      classify: () => 'station',
      keepTags: ['name'],
    });

    expect(fc.features[0]).toMatchObject({
      geometry: { type: 'Point', coordinates: [13.04565, 47.81296] },
      properties: { osm: 'node/5', name: 'Salzburg Hauptbahnhof' },
    });
  });
});
