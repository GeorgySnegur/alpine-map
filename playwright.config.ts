import { defineConfig, devices } from '@playwright/test';

// Uncommon port, so the tests never reuse another project's preview server.
const PORT = 4791;

export default defineConfig({
  testDir: 'e2e',
  // WebGL runs in software (SwiftShader) here, so give the map time.
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/projects/alpine-map/`,
    trace: 'retain-on-failure',
    // Headless Chromium has no GPU; SwiftShader gives it software WebGL.
    launchOptions: {
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  // `vite preview` sends the production CSP (see csp.ts and vite.config.ts).
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/projects/alpine-map/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
