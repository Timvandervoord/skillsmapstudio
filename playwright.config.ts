import { defineConfig, devices } from '@playwright/test';

// To run parts at the same time in separate processes, give each its own E2E_PORT, at least 2 apart.
const firstPort = Number(process.env.E2E_PORT || 4273);

// By default not the ports of `npm run dev` and `npm run preview`, so that these can keep running.
const sites = [
  { name: 'root', port: firstPort, base: '/' },
  { name: 'subdirectory', port: firstPort + 1, base: '/sub/map/' },
].map((site) => ({ ...site, url: `http://127.0.0.1:${site.port}${site.base}` }));

const rootUrl = `http://127.0.0.1:${firstPort}/`;

export default defineConfig({
  testDir: 'tests/e2e',
  // Every process empties this folder when it starts, so they cannot share it.
  outputDir: `test-results/${firstPort}`,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? 'list' : 'dot',
  // Every test runs on both sites in Chromium, and on the first site in the other browsers.
  // Open pages with a relative address, such as page.goto('./').
  projects: [
    ...sites.map(({ name, url }) => ({
      name,
      use: { ...devices['Desktop Chrome'], baseURL: url },
    })),
    { name: 'firefox', use: { ...devices['Desktop Firefox'], baseURL: rootUrl } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], baseURL: rootUrl } },
  ],
  webServer: sites.map(({ name, port, base, url }) => ({
    name,
    // Vite allows one process per project by default; here two run at the same time on purpose.
    command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort --base ${base} --bypass-lock`,
    url,
    reuseExistingServer: false,
  })),
});
