import { fileURLToPath } from 'node:url';
import { build, createServer } from 'vite';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));

const policy =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'";

async function buildIndexHtml(): Promise<string> {
  const result = await build({ root, logLevel: 'silent', build: { write: false } });
  if (!('output' in result)) throw new Error('Expected a single build result');
  const page = result.output.find((file) => file.fileName === 'index.html');
  if (page?.type !== 'asset') throw new Error('The build has no index.html');
  // Vite writes the quotes of the policy as character references, which browsers read as quotes.
  return page.source.toString().replaceAll('&#39;', "'");
}

describe('content security policy', () => {
  it('is in the built page, literally and before anything that it must control', async () => {
    const html = await buildIndexHtml();
    const tag = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
    expect(html).toContain(tag);
    expect(html.indexOf(tag)).toBeLessThan(html.search(/<(script|link|style)/));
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
