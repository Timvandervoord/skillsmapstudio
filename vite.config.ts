import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';
import { contentSecurityPolicy } from './scripts/content-security-policy.ts';

export default defineConfig({
  // Relative, so that the build also works in a subdirectory.
  base: './',
  build: {
    // The Content Security Policy does not allow fonts from data: addresses.
    assetsInlineLimit: 0,
    // The polyfill uses fetch, which the policy forbids, and every supported browser preloads itself.
    modulePreload: { polyfill: false },
    rolldownOptions: { input: ['index.html', 'manual.nl.html', 'manual.en.html'] },
  },
  plugins: [svelte(), contentSecurityPolicy()],
  test: {
    include: ['*.test.ts', 'scripts/**/*.test.ts', 'src/**/*.test.ts'],
    coverage: {
      include: ['src/core/**/*.ts'],
      exclude: ['src/core/fixtures/**'],
      reporter: ['text'],
      thresholds: { lines: 95, branches: 95 },
    },
  },
});
