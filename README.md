# Alpine Infrastructure Map

An interactive map of critical infrastructure in **Land Salzburg**, Austria: power lines and substations, major roads, railways and stations, ski lifts and administrative regions.

Live: [georgysnegur.com/projects/alpine-map](https://georgysnegur.com/projects/alpine-map/)

Built with TypeScript, Vite and [MapLibre GL JS](https://maplibre.org/), on [OpenStreetMap](https://www.openstreetmap.org/) data and a self-hosted [Protomaps](https://protomaps.com/) basemap.

## How it works

- **Data snapshots, not live queries.**
  - `npm run fetch-data` asks the Overpass API for each layer inside the Land Salzburg boundary (OSM relation 86539).
  - It converts the result to GeoJSON, keeps only the tags the popups need, simplifies the lines (Douglas-Peucker) and rounds coordinates to about 1 m.
  - The files are committed in `public/data/`, so visitors never wait for Overpass.
- **Everything self-hosted.**
  - The basemap is one PMTiles file, read with HTTP range requests. The glyphs, sprites and MapLibre worker are served from the same origin.
  - The page runs under a strict Content Security Policy (`default-src 'self'`, no inline scripts or styles, no third-party hosts). The Playwright tests run against the same policy.
- **One file per layer.**
  - Each file in `src/layers/` defines its Overpass query, how OSM tags map to style classes, its colours and legend, and its popup fields.
  - `src/registry.ts` lists them. A new layer is one new file plus one line.
  - The layer contract (`src/types.ts`) already allows vector-tile and elevation (`raster-dem`) sources, for 3D terrain later.

## Colours

The palette was checked for colour-vision deficiency and contrast against both basemap themes.

| Layer   | How classes are told apart                                          |
| ------- | ------------------------------------------------------------------- |
| Power   | Orange ramp plus line width by voltage (380 / 220 / 110 kV / lower) |
| Roads   | Blue ramp plus width by road class                                  |
| Rail    | Neutral ink with patterns (railway hatch, dashes)                   |
| Lifts   | One plum hue with patterns (solid, dashed, dotted)                  |
| Regions | Neutral greys                                                       |

Classes never depend on colour alone.

## Scripts

| Command                      | What it does                                                         |
| ---------------------------- | -------------------------------------------------------------------- |
| `npm run dev`                | Dev server                                                           |
| `npm run check`              | Typecheck, Prettier, unit tests, build                               |
| `npm run test:e2e`           | Playwright feature tests (desktop and phone) with the production CSP |
| `npm run fetch-data [layer]` | Refresh the OSM snapshots                                            |
| `npm run fetch-basemap`      | Download the Protomaps extract, glyphs and sprites                   |
| `npm run export`             | Build and copy into the portfolio repo                               |

## Data and licences

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the ODbL.
- Basemap by [Protomaps](https://protomaps.com/).
- Noto Sans glyphs under the SIL Open Font License.
