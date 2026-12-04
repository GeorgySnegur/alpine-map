// npm run fetch-data [layer-id ...]
// Queries Overpass for every GeoJSON layer in the registry and writes one
// snapshot per layer to public/data/<id>-<date>.geojson, plus the manifest the
// app reads. Run it by hand when you want fresh data, then commit the result.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { registry } from '../src/registry.ts';
import type { GeoJsonLayer } from '../src/types.ts';
import { toSnapshot } from './lib/snapshot.ts';

const ROOT = join(import.meta.dirname, '..');
const DATA_DIR = join(ROOT, 'public', 'data');
const MANIFEST = join(ROOT, 'src', 'generated', 'data-manifest.json');

// Land Salzburg is OSM relation 86539; Overpass areas add 3600000000.
const AREA = 'area(id:3600086539)->.salzburg;';
// Override with OVERPASS_URL=... if the main instance is busy.
const ENDPOINTS = process.env.OVERPASS_URL
  ? [process.env.OVERPASS_URL]
  : ['https://overpass-api.de/api/interpreter'];
const ATTEMPTS = 10;
const USER_AGENT = 'alpine-map-fetch/1.0 (static snapshot, run by hand)';

interface Manifest {
  date: string;
  files: Record<string, string>;
}

function buildQuery(layer: GeoJsonLayer): string {
  return `[out:json][timeout:300];${AREA}(${layer.snapshot.query});out body;>;out skel qt;`;
}

async function overpass(query: string): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const endpoint = ENDPOINTS[attempt % ENDPOINTS.length]!;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(360_000),
      });
      const text = await response.text();
      // Overpass reports some errors as HTTP 200 with an HTML page or a `remark`.
      if (response.ok && text.startsWith('{')) {
        const json = JSON.parse(text) as { remark?: string };
        if (!json.remark?.includes('error')) return json;
        lastError = new Error(`${endpoint}: ${json.remark}`);
      } else {
        lastError = new Error(
          `${endpoint}: HTTP ${response.status} ${text.slice(0, 120)}`,
        );
      }
    } catch (error) {
      lastError = error;
    }
    const wait = Math.min(30_000 * (attempt + 1), 180_000);
    console.warn(`  retry in ${wait / 1000}s (${String(lastError)})`);
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  throw lastError;
}

async function readManifest(): Promise<Manifest> {
  try {
    return JSON.parse(await readFile(MANIFEST, 'utf8')) as Manifest;
  } catch {
    return { date: '', files: {} };
  }
}

async function main(): Promise<void> {
  const only = process.argv.slice(2);
  const layers = registry.filter(
    (l): l is GeoJsonLayer =>
      l.source.kind === 'geojson' && (only.length === 0 || only.includes(l.id)),
  );
  const date = new Date().toISOString().slice(0, 10);
  const manifest = await readManifest();
  await mkdir(DATA_DIR, { recursive: true });

  for (const layer of layers) {
    console.log(`${layer.id}: querying Overpass…`);
    const json = await overpass(buildQuery(layer));
    const snapshot = toSnapshot(json, {
      classify: layer.classify,
      keepTags: layer.snapshot.keepTags,
      simplifyTolerance: layer.snapshot.simplifyTolerance,
      areasAsPoints: layer.snapshot.areasAsPoints,
    });

    // Old snapshots of this layer go; the dated name keeps caches honest.
    for (const file of await readdir(DATA_DIR)) {
      if (file.startsWith(`${layer.id}-`)) await rm(join(DATA_DIR, file));
    }
    const name = `${layer.id}-${date}.geojson`;
    const body = JSON.stringify(snapshot);
    await writeFile(join(DATA_DIR, name), body);
    manifest.files[layer.id] = `data/${name}`;

    const counts: Record<string, number> = {};
    for (const f of snapshot.features) {
      counts[f.properties.class] = (counts[f.properties.class] ?? 0) + 1;
    }
    console.log(
      `  ${snapshot.features.length} features, ${(body.length / 1024).toFixed(0)} KB`,
      counts,
    );
  }

  manifest.date = date;
  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Manifest written (${date}).`);
}

await main();
