import { defineConfig } from 'vitest/config';
import { PRODUCTION_HEADERS } from './csp.ts';

// The app is served from georgysnegur.com/projects/alpine-map/.
export const BASE = '/projects/alpine-map/';

export default defineConfig({
  base: BASE,
  build: {
    // Never inline files as data: URLs. The production CSP only allows fonts from 'self'.
    assetsInlineLimit: 0,
    // maplibre-gl is about 1 MB on its own; that is expected for a map app.
    chunkSizeWarningLimit: 1500,
  },
  preview: {
    headers: PRODUCTION_HEADERS,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
  },
});
