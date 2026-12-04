import { describe, expect, it } from 'vitest';
import { popupContent } from './popup.ts';
import { power } from './layers/power.ts';
import { roads } from './layers/roads.ts';
import { regions } from './layers/regions.ts';

describe('popupContent', () => {
  it('shows curated fields in order, formatted, in English', () => {
    const content = popupContent(
      power,
      {
        osm: 'way/100',
        class: '220',
        name: 'Tauernleitung',
        voltage: '220000;110000',
        operator: 'Austrian Power Grid',
      },
      'en',
    );

    expect(content).toEqual({
      title: 'Tauernleitung',
      subtitle: 'Power grid · 220 kV',
      rows: [
        { label: 'Voltage', value: '220 kV, 110 kV' },
        { label: 'Operator', value: 'Austrian Power Grid' },
      ],
      osmUrl: 'https://www.openstreetmap.org/way/100',
    });
  });

  it('uses German labels and number formats', () => {
    const content = popupContent(
      regions,
      {
        osm: 'relation/86539',
        class: 'state',
        name: 'Salzburg',
        admin_level: '4',
        population: '568346',
      },
      'de',
    );

    expect(content.subtitle).toBe('Verwaltungsgrenzen · Bundesland Salzburg');
    expect(content.rows).toEqual([
      { label: 'Ebene', value: 'Bundesland Salzburg' },
      { label: 'Einwohner', value: '568\u00a0346' },
    ]);
  });

  it('hides fields the feature does not have', () => {
    const content = popupContent(power, { osm: 'way/1', class: 'low' }, 'en');

    expect(content.rows).toEqual([]);
  });

  it('falls back to the class label when there is no name', () => {
    const content = popupContent(
      power,
      { osm: 'node/1', class: 'substation' },
      'de',
    );

    expect(content.title).toBe('Umspannwerk');
  });

  it('lets a layer build its own title (road ref + name)', () => {
    const content = popupContent(
      roads,
      {
        osm: 'way/5',
        class: 'motorway',
        ref: 'A10',
        name: 'Tauern Autobahn',
        highway: 'motorway',
      },
      'en',
    );

    expect(content.title).toBe('A10 Tauern Autobahn');
    expect(content.rows[0]).toEqual({ label: 'Type', value: 'Motorway' });
  });
});
