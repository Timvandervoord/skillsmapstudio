import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: fileURLToPath(new URL('.', import.meta.url)) });

/** Lints code as if it were in a file at this path; the file does not have to exist. */
async function lint(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  if (!result) throw new Error(`ESLint ignores ${filePath}`);
  return result.messages.map((message) => message.ruleId ?? message.message);
}

const importRule = 'no-restricted-imports';
const syntaxRule = 'no-restricted-syntax';

describe('direction of dependencies', () => {
  it.each([
    ['core', 'platform'],
    ['core', 'state'],
    ['core', 'ui'],
    ['core', 'i18n'],
    ['platform', 'state'],
    ['platform', 'ui'],
    ['platform', 'i18n'],
    ['state', 'ui'],
    ['state', 'i18n'],
    ['i18n', 'platform'],
    ['i18n', 'state'],
    ['i18n', 'ui'],
  ])('%s cannot use %s', async (from, to) => {
    const file = `src/${from}/example.ts`;
    expect(await lint(file, `import { a } from '../${to}/a';\na();\n`)).toEqual([importRule]);
    expect(
      await lint(file, `import type { A } from '../${to}/a';\nexport const a: A = 1;\n`),
    ).toEqual([importRule]);
    expect(await lint(file, `export { a } from '../${to}/a';\n`)).toEqual([importRule]);
    expect(await lint(file, `export * from '../${to}';\n`)).toEqual([importRule]);
    expect(await lint(file, `await import('../${to}/a');\n`)).toEqual([syntaxRule]);
    expect(await lint(file, `export type A = import('../${to}/a').A;\n`)).toEqual([syntaxRule]);
  });

  it.each([
    ['platform', 'core'],
    ['state', 'platform'],
    ['state', 'core'],
    ['ui', 'state'],
    ['ui', 'platform'],
    ['ui', 'core'],
    ['ui', 'i18n'],
    ['i18n', 'core'],
  ])('%s can use %s', async (from, to) => {
    const file = `src/${from}/example.ts`;
    const code = `import { a } from '../${to}/a';\na();\nawait import('../${to}/b');\n`;
    expect(await lint(file, code)).toEqual([]);
  });

  it.each([
    ['src/core/deep/example.ts', '../../ui/a'],
    ['src/core/example.ts', '../../src/ui/a'],
    ['src/core/example.ts', './../ui/a'],
    ['src/core/example.ts', '/src/ui/a'],
    ['src/core/example.ts', '../UI/a'],
    ['src/core/example.test.ts', '../state/a'],
    ['src/state/example.svelte.ts', '../ui/App.svelte'],
  ])('%s cannot use %s', async (file, source) => {
    expect(await lint(file, `import { a } from '${source}';\na();\n`)).toEqual([importRule]);
  });

  it('does not confuse files in the same folder with a layer', async () => {
    const code = "import { a } from './ui-text';\nimport { b } from './state';\na(b);\n";
    expect(await lint('src/core/example.ts', code)).toEqual([]);
  });

  it.each(['core', 'platform', 'state', 'ui', 'i18n'])(
    '%s cannot import src/ itself or its entry point',
    async (layer) => {
      const file = `src/${layer}/example.ts`;
      for (const source of ['..', '../', '../main', '../main.ts', '../index', '/src/main.ts']) {
        expect(await lint(file, `import { a } from '${source}';\na();\n`)).toEqual([importRule]);
        expect(await lint(file, `await import('${source}');\n`)).toEqual([syntaxRule]);
      }
    },
  );

  it.each(['..', '../', '../index', '../main'])(
    'explains in a subfolder of a layer what to import instead of %s',
    async (source) => {
      const [result] = await eslint.lintText(`import { a } from '${source}';\na();\n`, {
        filePath: 'src/core/deep/example.ts',
      });
      // Here the path stays inside the layer, so a message about src/ alone would be wrong.
      expect(result?.messages.map(({ message }) => message)).toEqual([
        expect.stringContaining('Import the file itself, not the index of a folder above'),
      ]);
    },
  );

  it('allows files from a folder above in the same layer', async () => {
    const code = "import { a } from '../a';\na();\n";
    expect(await lint('src/core/deep/example.ts', code)).toEqual([]);
  });

  it('allows the index of a layer and of the own folder', async () => {
    const code = "import { a } from '../core/index';\nimport { b } from './index';\na(b);\n";
    expect(await lint('src/state/example.ts', code)).toEqual([]);
  });

  it.each(['src/shared.ts', 'src/index.ts', 'src/Shared.svelte', 'src/shared/a.ts'])(
    'does not allow %s, because it belongs to no layer',
    async (file) => {
      expect(await lint(file, '')).toEqual([syntaxRule]);
    },
  );

  it('allows the entry point', async () => {
    const code = "import App from './ui/App.svelte';\nApp();\n";
    expect(await lint('src/main.ts', code)).toEqual([]);
  });

  it('cannot be avoided with a computed import', async () => {
    expect(await lint('src/core/example.ts', 'await import(`../ui/a`);\n')).toEqual([syntaxRule]);
  });

  it('applies to components', async () => {
    const component = '<script lang="ts">\n  import { a } from \'../ui/a\';\n</script>\n\n{a}\n';
    expect(await lint('src/ui/Example.svelte', component)).toEqual([]);
    expect(await lint('src/state/Example.svelte', component)).toEqual([importRule]);
  });
});

describe('core', () => {
  it.each(['svelte', 'svelte/store', '@sveltejs/kit', 'idb', './Example.svelte', './a.svelte.ts'])(
    'cannot import %s',
    async (source) => {
      const code = `import { a } from '${source}';\na();\n`;
      expect(await lint('src/core/example.ts', code)).toEqual([importRule]);
      expect(await lint('src/core/example.ts', `await import('${source}');\n`)).toEqual([
        syntaxRule,
      ]);
    },
  );

  it('cannot contain Svelte files, which have runes without an import', async () => {
    expect(await lint('src/core/a.svelte.ts', 'export const a = $state(0);\n')).toContain(
      syntaxRule,
    );
    expect(await lint('src/core/A.svelte', '<p>text</p>\n')).toContain(syntaxRule);
  });

  it.each([
    'document.title;',
    'window.name;',
    'globalThis.document;',
    'self.origin;',
    'localStorage.clear();',
    'sessionStorage.clear();',
    "indexedDB.open('a');",
    "fetch('a');",
    'navigator.language;',
    'console.log(1);',
    'new DOMParser();',
  ])('cannot use the browser: %s', async (code) => {
    expect(await lint('src/core/example.ts', `${code}\n`)).toContain('no-restricted-globals');
  });

  it('can use the language, its own names and pure functions that servers also have', async () => {
    const code = [
      'export function example(name: string, document: { title: string }): string {',
      '  const bytes = new TextEncoder().encode(name);',
      '  return crypto.randomUUID() + document.title + structuredClone(bytes).length + Math.PI;',
      '}',
      "export { z } from 'zod';",
      '',
    ].join('\n');
    expect(await lint('src/core/example.ts', code)).toEqual([]);
  });

  it('is the only layer without the browser', async () => {
    expect(await lint('src/platform/example.ts', 'document.title = localStorage.a;\n')).toEqual([]);
  });
});

describe('forbidden everywhere', () => {
  it.each([
    ['any', 'export const a: any = 1;', '@typescript-eslint/no-explicit-any'],
    ['!', "document.querySelector('a')!.click();", '@typescript-eslint/no-non-null-assertion'],
    ['innerHTML', "document.body.innerHTML = 'a';", 'no-restricted-properties'],
    ['computed innerHTML', "document.body['innerHTML'] = 'a';", 'no-restricted-properties'],
    ['outerHTML', "document.body.outerHTML = 'a';", 'no-restricted-properties'],
    [
      'insertAdjacentHTML',
      "document.body.insertAdjacentHTML('beforeend', 'a');",
      'no-restricted-properties',
    ],
    ['srcdoc', "document.querySelector('iframe').srcdoc = 'a';", 'no-restricted-properties'],
    ['setHTMLUnsafe', "document.body.setHTMLUnsafe('a');", 'no-restricted-properties'],
    [
      'createContextualFragment',
      "new Range().createContextualFragment('a');",
      'no-restricted-properties',
    ],
    ['document.write', "document.write('a');", 'no-restricted-properties'],
    ['document.writeln', "document.writeln('a');", 'no-restricted-properties'],
    ['window.document.write', "window.document.write('a');", syntaxRule],
    ['setAttribute style', "document.body.setAttribute('style', 'a');", syntaxRule],
    ['setAttribute srcdoc', "document.body.setAttribute('srcdoc', 'a');", syntaxRule],
    ['setAttributeNS style', "document.body.setAttributeNS(null, 'style', 'a');", syntaxRule],
    ['assigned innerHTML', "Object.assign(document.body, { innerHTML: 'a' });", syntaxRule],
    ['eval', "eval('a');", 'no-eval'],
    ['window.eval', "window.eval('a');", 'no-eval'],
    ['indirect eval', "(0, eval)('a');", 'no-eval'],
    ['Function', "new Function('a');", 'no-new-func'],
    ['setTimeout with text', "setTimeout('a', 1);", 'no-implied-eval'],
  ])('%s', async (_, code, rule) => {
    expect(await lint('src/platform/example.ts', `${code}\n`)).toContain(rule);
    const component = `<script lang="ts">\n  ${code}\n</script>\n`;
    expect(await lint('src/ui/Example.svelte', component)).toContain(rule);
  });

  it.each([
    ['{@html}', '{@html text}', 'svelte/no-at-html-tags'],
    ['a style attribute', '<p style="color: red">{text}</p>', syntaxRule],
    ['a computed style attribute', '<p style={text}>a</p>', syntaxRule],
    ['a style attribute in short form', '<p {style}>a</p>', syntaxRule],
    ['an innerHTML attribute', '<p innerHTML={text}></p>', syntaxRule],
    ['a srcdoc attribute', '<iframe title="a" srcdoc={text}></iframe>', syntaxRule],
    ['an innerHTML binding', '<p contenteditable bind:innerHTML={text}></p>', syntaxRule],
    ['eval in the markup', "<p>{eval('a')}</p>", 'no-eval'],
  ])('%s in a component', async (_, markup, rule) => {
    const code = `<script lang="ts">\n  let { text = $bindable(), style } = $props();\n</script>\n\n${markup}\n`;
    expect(await lint('src/ui/Example.svelte', code)).toContain(rule);
  });

  it.each(['js', 'mjs', 'cjs', 'mts', 'cts'])('also in .%s files', async (extension) => {
    const code = "document.body.innerHTML = eval('a');\n";
    const found = await lint(`src/platform/example.${extension}`, code);
    expect(found).toEqual(expect.arrayContaining(['no-restricted-properties', 'no-eval']));
    expect(await lint(`src/core/example.${extension}`, "import '../ui/a';\n")).toEqual([
      importRule,
    ]);
  });

  it('allows other attributes and other write methods', async () => {
    const code =
      "document.body.setAttribute('class', 'style');\nexport const a = (b: WritableStreamDefaultWriter) => b.write('a');\n";
    expect(await lint('src/platform/example.ts', code)).toEqual([]);
  });

  it('allows style directives', async () => {
    const code = '<p style:color="red" style:--size={1}>a</p>\n';
    expect(await lint('src/ui/Example.svelte', code)).toEqual([]);
  });
});
