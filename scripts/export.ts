// npm run export
// Copies the built app (dist/) into the portfolio repo, where it is served at
// /projects/alpine-map/. Run `npm run build` first (the npm script does).
// Set PORTFOLIO_DIR if the portfolio repo is not next to this one.
import { existsSync } from 'node:fs';
import { cp, readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const PORTFOLIO = resolve(
  process.env.PORTFOLIO_DIR ?? join(ROOT, '..', 'portfolio-website'),
);
const TARGET = join(PORTFOLIO, 'public', 'projects', 'alpine-map');

if (process.env.VITE_NO_BASEMAP === '1') {
  throw new Error('Do not export a build made with VITE_NO_BASEMAP=1.');
}
if (!existsSync(join(PORTFOLIO, 'package.json'))) {
  throw new Error(
    `Portfolio repo not found at ${PORTFOLIO}. Set PORTFOLIO_DIR.`,
  );
}
if (!existsSync(join(DIST, 'index.html'))) {
  throw new Error('dist/ is missing. Run `npm run build` first.');
}
const tiles = existsSync(join(DIST, 'tiles'))
  ? await readdir(join(DIST, 'tiles'))
  : [];
if (!tiles.some((f) => f.endsWith('.pmtiles'))) {
  throw new Error(
    'No basemap in dist/tiles. Run `npm run fetch-basemap` first.',
  );
}

// Replace the old export completely, so removed files do not linger.
await rm(TARGET, { recursive: true, force: true });
await cp(DIST, TARGET, { recursive: true });
console.log(`Exported dist/ to ${TARGET}`);
