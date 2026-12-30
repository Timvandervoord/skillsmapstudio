import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, createServer } from 'vite';
import { describe, expect, it } from 'vitest';
import { policy as builtPolicy } from './content-security-policy.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

const policy =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'";

/** The built pages by name. */
async function buildPages(): Promise<Record<string, string>> {
  const result = await build({ root, logLevel: 'silent', build: { write: false } });
  if (!('output' in result)) throw new Error('Expected a single build result');
  return Object.fromEntries(
    result.output.flatMap((file) =>
      file.type === 'asset' && file.fileName.endsWith('.html')
        ? // Vite writes the quotes of the policy as character references, which browsers read as quotes.
          [[file.fileName, file.source.toString().replaceAll('&#39;', "'")]]
        : [],
    ),
  );
}

describe('content security policy', () => {
  it('is in every built page, literally and before anything that it must control', async () => {
    const pages = await buildPages();
    expect(Object.keys(pages).sort()).toEqual(['index.html', 'manual.en.html', 'manual.nl.html']);
    const tag = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
    for (const [name, html] of Object.entries(pages)) {
      expect(html, name).toContain(tag);
      expect(html.indexOf(tag), name).toBeLessThan(html.search(/<(script|link|style)/));
    }
  });

  it('is also the header of the web server, which can forbid frames as well', () => {
    const caddyfile = readFileSync(new URL('../Caddyfile', import.meta.url), 'utf8');
    const headers = [...caddyfile.matchAll(/Content-Security-Policy\S*\s+"([^"]*)"/g)];
    expect(headers.map(([, value]) => value)).toEqual([`${builtPolicy}; frame-ancestors 'none'`]);
  });

  it('is absent during development, because hot reloading needs what it forbids', async () => {
    const server = await createServer({
      root,
      logLevel: 'silent',
      server: { middlewareMode: true, ws: false },
    });
    try {
      const html = await server.transformIndexHtml('/', '<!doctype html><head></head>');
      expect(html).not.toContain('Content-Security-Policy');
    } finally {
      await server.close();
    }
  });
});
