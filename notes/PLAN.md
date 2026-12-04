# Alpine Infrastructure Map - agreed plan (v1)

Agreed in a grilling session on 2026-12-04.

## Goal

Portfolio piece for utilities and transport companies: show understanding of GIS and infrastructure, and learn along the way.

## Repos and hosting

- This repo (`GeorgySnegur/alpine-map`, public) is built with `base: '/projects/alpine-map/'`.
- `npm run export` builds and copies `dist/` into `portfolio-website/public/projects/alpine-map/`. It ships through a normal portfolio PR, CI and rsync.
- URL: `georgysnegur.com/projects/alpine-map/`. `/projects/infra/` stays the VPS page.
- Portfolio repo changes:
  - `public/projects/alpine-map/` in `.prettierignore`.
  - `*.pmtiles` in Git LFS.
  - Homepage card (EN/DE) after v1 is done.
- First a separate portfolio PR: rsync `--chmod=D755,F644` (fixes the 403 on new folders).

## Security

- The production CSP stays unchanged and strict (see `csp.ts`).
- Everything is self-hosted: the basemap PMTiles file, glyphs, sprites, the MapLibre worker and the GeoJSON files.
- No Overpass or tile requests at runtime.

## Data

- Extent: all of Land Salzburg. The map opens on the whole state.
- `npm run fetch-data`:
  - Queries Overpass, converts with osmtogeojson, simplifies, and rounds coordinates to 5 decimals.
  - Writes one committed GeoJSON per layer with a dated file name, and records the snapshot date.
- Layers:
  - Regions: admin_level 4/6/8, with municipalities only when zoomed in. On at load.
  - Power: `power=line` by voltage band (380/220/110/lower kV) and `power=substation`. On at load.
  - Roads: motorway, trunk, primary and their links, by class, with `ref` labels. On at load.
  - Rail and stations: rail, narrow_gauge, light_rail, tram, plus station and halt. Off at load.
  - Ski lifts: `aerialway=*` except goods and zip_line, by type. Off at load.
- Basemap: a Protomaps extract up to zoom 14 (no more than 150 MB), light/dark by `prefers-color-scheme`. `npm run fetch-basemap` downloads it; it is gitignored here.

## Architecture

- One definition per file in `src/layers/`:
  - id and EN/DE label,
  - `source` (`geojson` now; `raster-dem`/`vector` are allowed by the type for later),
  - Overpass query,
  - classes (colour and legend),
  - style,
  - popup fields.
- `src/registry.ts` lists the layers. A new layer means one file plus one line.
- GeoJSON loads the first time a layer is switched on. Full geometries stay in the browser for v2.
- 3D terrain later: a `raster-dem` layer plus `map.setTerrain()`.

## UI

- Full-screen map with a slim header: back link, EN/DE switch, GitHub link.
- Layer panel with checkbox toggles and legends. On phones it becomes a bottom sheet.
- Popups show curated fields and a "View on OpenStreetMap" link.
- Colours are colour-blind safe and pass WCAG contrast in both themes.
- Attribution: "© OpenStreetMap contributors" and Protomaps, plus the data date.

## Quality

- `npm run check` runs typecheck, Prettier, vitest and build.
- Unit tests cover the transform, simplification, popup mapping, registry and i18n.
- Playwright tests run against `vite preview` with the production CSP:
  - render,
  - toggles,
  - popups,
  - EN/DE,
  - zero CSP violations.
- CI: GitHub Actions with a `check` job and an `e2e` job.

## Out of scope for v1

turf.js and analysis, terrain, bus stops.
