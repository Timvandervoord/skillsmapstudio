import { defineConfig, devices } from '@playwright/test';

// Not the ports of `npm run dev` and `npm run preview`, so that these can keep running.
const sites = [
  { name: 'root', port: 4273, base: '/' },
  { name: 'subdirectory', port: 4274, base: '/sub/map/' },
].map((site) => ({ ...site, url: `http://127.0.0.1:${site.port}${site.base}` }));

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  // Every test runs on both sites. Open pages with a relative address, such as page.goto('./').
  projects: sites.map(({ name, url }) => ({
    name,
    use: { ...devices['Desktop Chrome'], baseURL: url },
  })),
  webServer: sites.map(({ name, port, base, url }) => ({
    name,
    // Vite allows one process per project by default; here two run at the same time on purpose.
    command: `npx vite preview --host 127.0.0.1 --port ${port} --strictPort --base ${base} --bypass-lock`,
    url,
    reuseExistingServer: false,
  })),
});
