import { describe, expect, it } from 'vitest';
import { registry } from './registry.ts';
import manifest from './generated/data-manifest.json';

describe('layer registry', () => {
  it('has the five v1 layers, regions first so it draws underneath', () => {
    expect(registry.map((l) => l.id)).toEqual([
      'regions',
      'power',
      'roads',
      'rail',
      'lifts',
    ]);
  });

  it('has unique layer ids', () => {
    const ids = registry.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(registry.map((l) => [l.id, l] as const))(
    '%s has English and German text everywhere',
    (_, layer) => {
      const texts = [layer.label, ...layer.classes.map((c) => c.label)];
      if (layer.source.kind === 'geojson' && 'popup' in layer) {
        texts.push(...layer.popup.fields.map((f) => f.label));
      }
      for (const text of texts) {
        expect(text.en.trim()).not.toBe('');
        expect(text.de.trim()).not.toBe('');
      }
    },
  );

  it.each(registry.map((l) => [l.id, l] as const))(
    '%s has unique style layer ids',
    (_, layer) => {
      const ids = layer.style('light').map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    },
  );

  it('opens with regions, power and roads switched on', () => {
    expect(registry.filter((l) => l.defaultVisible).map((l) => l.id)).toEqual([
      'regions',
      'power',
      'roads',
    ]);
  });

  it('has a data snapshot for every GeoJSON layer', () => {
    const files = manifest.files as Record<string, string>;
    for (const layer of registry) {
      if (layer.source.kind !== 'geojson') continue;
      expect(files[layer.id], layer.id).toMatch(
        new RegExp(`^data/${layer.id}-\\d{4}-\\d{2}-\\d{2}\\.geojson$`),
      );
    }
  });
});
