import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import packageJson from '../package.json' with { type: 'json' };

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const licenseFiles: Record<keyof typeof packageJson.dependencies, string> = {
  '@fontsource/familjen-grotesk': 'LICENSE',
  idb: 'LICENSE',
  svelte: 'LICENSE.md',
  zod: 'LICENSE',
};

it.each(Object.entries(licenseFiles))('publishes the license of %s to the letter', (name, file) => {
  expect(read('../public/licenses.txt')).toContain(read(`../node_modules/${name}/${file}`).trim());
});
