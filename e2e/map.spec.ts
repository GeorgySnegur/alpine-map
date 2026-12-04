import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, mapIdle, openMap, openPanel, test } from './fixtures.ts';
import manifest from '../src/generated/data-manifest.json' with { type: 'json' };

type Map = import('maplibre-gl').Map;
declare global {
  interface Window {
    alpineMap: Map;
  }
}

function visibility(page: Page, layerId: string) {
  return page.evaluate(
    (id) => window.alpineMap.getLayoutProperty(id, 'visibility') as string,
    layerId,
  );
}

/** First vertex of the first feature of a class in a committed snapshot. */
function firstCoordinate(layer: string, cls: string): [number, number] {
  const file = (manifest.files as Record<string, string>)[layer]!;
  const data = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', 'public', file), 'utf8'),
  ) as GeoJSON.FeatureCollection;
  const feature = data.features.find((f) => f.properties?.class === cls)!;
  const g = feature.geometry;
  if (g.type === 'Point') return g.coordinates as [number, number];
  if (g.type === 'LineString') {
    // A vertex in the middle of the line, away from where other lines meet.
    return g.coordinates[Math.floor(g.coordinates.length / 2)] as [
      number,
      number,
    ];
  }
  throw new Error(`unexpected geometry ${g.type}`);
}

test('renders the map with the default layers on', async ({
  page,
  cspViolations,
}) => {
  void cspViolations;
  await openMap(page);

  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Alpine Infrastructure Map',
  );
  await openPanel(page);
  for (const name of ['Administrative regions', 'Power grid', 'Major roads']) {
    await expect(page.getByRole('checkbox', { name })).toBeChecked();
  }
  for (const name of ['Rail and stations', 'Ski lifts']) {
    await expect(page.getByRole('checkbox', { name })).not.toBeChecked();
  }
  await mapIdle(page);
  expect(await visibility(page, 'power-lines')).toBe('visible');
});

test('toggles layers on and off, loading data on first use', async ({
  page,
  cspViolations,
}) => {
  void cspViolations;
  await openMap(page);
  await openPanel(page);

  await page.getByRole('checkbox', { name: 'Power grid' }).uncheck();
  expect(await visibility(page, 'power-lines')).toBe('none');

  // Lifts are not loaded at start; switching them on loads the snapshot.
  expect(
    await page.evaluate(() => window.alpineMap.getSource('lifts')),
  ).toBeUndefined();
  await page.getByRole('checkbox', { name: 'Ski lifts' }).check();
  await mapIdle(page);
  expect(
    await page.evaluate(() => window.alpineMap.isSourceLoaded('lifts')),
  ).toBe(true);
  expect(await visibility(page, 'lifts-cabins')).toBe('visible');

  await page.getByRole('checkbox', { name: 'Power grid' }).check();
  expect(await visibility(page, 'power-lines')).toBe('visible');
});

test('clicking a power line opens a popup with its details', async ({
  page,
  cspViolations,
}) => {
  void cspViolations;
  await openMap(page);
  const [lng, lat] = firstCoordinate('power', '380');
  await page.evaluate(
    ([x, y]) => window.alpineMap.jumpTo({ center: [x, y], zoom: 13 }),
    [lng, lat] as const,
  );
  await mapIdle(page);

  const box = (await page.locator('#map').boundingBox())!;
  const point = await page.evaluate(
    ([x, y]) => window.alpineMap.project([x, y]),
    [lng, lat] as const,
  );
  await page.mouse.click(box.x + point.x, box.y + point.y);

  const popup = page.locator('.maplibregl-popup');
  await expect(popup).toBeVisible();
  await expect(popup.locator('.popup-kicker')).toHaveText(
    'Power grid · 380 kV',
  );
  await expect(popup.getByText('Voltage')).toBeVisible();
  await expect(
    popup.getByRole('link', { name: 'View on OpenStreetMap' }),
  ).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\/way\/\d+$/);
});

test('switches to German and remembers the choice', async ({
  page,
  cspViolations,
}) => {
  void cspViolations;
  await openMap(page);

  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await openPanel(page, 'Ebenen anzeigen');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Alpine Infrastrukturkarte',
  );
  await expect(page.getByRole('checkbox', { name: 'Stromnetz' })).toBeChecked();
  await expect(
    page.getByRole('button', { name: 'DE', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Alpine Infrastrukturkarte',
  );
});

test('shows the OSM attribution and the data date', async ({
  page,
  cspViolations,
}) => {
  void cspViolations;
  await openMap(page);
  await expect(page.locator('.maplibregl-ctrl-attrib-inner')).toContainText(
    'OpenStreetMap contributors',
  );
  await expect(page.locator('.panel-foot time')).toHaveText(manifest.date);
});
