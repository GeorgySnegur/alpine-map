import { describe, expect, it } from 'vitest';
import { power } from './power.ts';
import { roads } from './roads.ts';
import { rail } from './rail.ts';
import { lifts } from './lifts.ts';
import { regions } from './regions.ts';

describe('power.classify', () => {
  it.each([
    [{ power: 'line', voltage: '380000' }, '380'],
    [{ power: 'line', voltage: '220000' }, '220'],
    [{ power: 'line', voltage: '110000' }, '110'],
    [{ power: 'line', voltage: '30000' }, 'low'],
    // Lines often carry two circuits: the highest voltage decides.
    [{ power: 'line', voltage: '110000;220000' }, '220'],
    [{ power: 'line' }, 'low'],
    [{ power: 'substation' }, 'substation'],
  ])('%o -> %s', (tags, expected) => {
    expect(power.classify(tags)).toBe(expected);
  });

  it('drops local distribution lines', () => {
    expect(power.classify({ power: 'minor_line', voltage: '400' })).toBeNull();
  });

  it('drops small local transformer stations (Trafostationen)', () => {
    expect(
      power.classify({ power: 'substation', substation: 'minor_distribution' }),
    ).toBeNull();
  });
});

describe('roads.classify', () => {
  it.each([
    [{ highway: 'motorway' }, 'motorway'],
    [{ highway: 'motorway_link' }, 'motorway'],
    [{ highway: 'trunk' }, 'trunk'],
    [{ highway: 'trunk_link' }, 'trunk'],
    [{ highway: 'primary' }, 'primary'],
    [{ highway: 'primary_link' }, 'primary'],
  ])('%o -> %s', (tags, expected) => {
    expect(roads.classify(tags)).toBe(expected);
  });

  it('drops smaller roads', () => {
    expect(roads.classify({ highway: 'secondary' })).toBeNull();
  });
});

describe('rail.classify', () => {
  it.each([
    [{ railway: 'rail' }, 'rail'],
    [{ railway: 'narrow_gauge' }, 'narrow_gauge'],
    [{ railway: 'station' }, 'station'],
    [{ railway: 'halt' }, 'station'],
  ])('%o -> %s', (tags, expected) => {
    expect(rail.classify(tags)).toBe(expected);
  });

  it('drops sidings and yard tracks', () => {
    expect(rail.classify({ railway: 'rail', service: 'siding' })).toBeNull();
  });

  // Salzburg has no tram or light rail (the O-Bus is a trolleybus, the
  // Lokalbahn is tagged as rail), so the layer does not offer an empty class.
  it.each(['tram', 'light_rail'])('drops %s', (value) => {
    expect(rail.classify({ railway: value })).toBeNull();
  });

  it('drops abandoned lines', () => {
    expect(rail.classify({ railway: 'abandoned' })).toBeNull();
  });
});

describe('lifts.classify', () => {
  it.each([
    [{ aerialway: 'cable_car' }, 'cable_car'],
    [{ aerialway: 'gondola' }, 'gondola'],
    [{ aerialway: 'mixed_lift' }, 'gondola'],
    [{ aerialway: 'chair_lift' }, 'chair_lift'],
    [{ aerialway: 'drag_lift' }, 'drag_lift'],
    [{ aerialway: 't-bar' }, 'drag_lift'],
    [{ aerialway: 'platter' }, 'drag_lift'],
    [{ aerialway: 'rope_tow' }, 'drag_lift'],
    [{ aerialway: 'magic_carpet' }, 'drag_lift'],
  ])('%o -> %s', (tags, expected) => {
    expect(lifts.classify(tags)).toBe(expected);
  });

  it.each(['goods', 'zip_line', 'station', 'pylon'])('drops %s', (value) => {
    expect(lifts.classify({ aerialway: value })).toBeNull();
  });
});

describe('regions.classify', () => {
  it.each([
    [{ boundary: 'administrative', admin_level: '4' }, 'state'],
    [{ boundary: 'administrative', admin_level: '6' }, 'district'],
    [{ boundary: 'administrative', admin_level: '8' }, 'municipality'],
  ])('%o -> %s', (tags, expected) => {
    expect(regions.classify(tags)).toBe(expected);
  });

  it('drops other admin levels', () => {
    expect(
      regions.classify({ boundary: 'administrative', admin_level: '2' }),
    ).toBeNull();
  });
});
