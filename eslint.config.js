import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import svelteConfig from './svelte.config.js';

/**
 * What a layer in src/ cannot import. A forbidden layer counts anywhere in a path that leaves the
 * folder, so that a detour such as `../../src/ui/` does not help. The price: files and folders
 * inside a layer cannot have the name of a layer it may not use.
 *
 * @typedef {{ pattern: string, message: string }} ImportBan
 */

/**
 * @param {string} layer
 * @param {string[]} forbiddenLayers
 * @returns {ImportBan}
 */
function banLayers(layer, forbiddenLayers) {
  return {
    pattern: `^(/|(.*/)?\\.\\./)(.*/)?(${forbiddenLayers.join('|')})(/|$)`,
    message: `${layer} cannot use ${forbiddenLayers.join(', ')}: ui → state → platform → core, and only ui uses i18n.`,
  };
}

/**
 * Imports of src/ itself or its entry point, which could pass on something from a higher layer.
 * A pattern does not know how deep a file is. In a subfolder of a layer, `..`, `../index` and
 * `../main` therefore are forbidden too, although they stay inside the layer.
 *
 * @type {ImportBan}
 */
const sourceRoot = {
  pattern: '(^/|\\.\\./|(^|/)src/)(main|index)(\\.[cm]?[jt]s)?$|(^|/)(\\.\\.|src)/?$',
  message:
    'Import the file itself, not the index of a folder above or a file called main: from here, that can be src/ or its entry point.',
};

/** @type {ImportBan} */
const svelteAndStorage = {
  pattern: '^(svelte|@sveltejs|idb)(/|$)|\\.svelte(\\.[jt]s)?$',
  message: 'core stays free of Svelte and storage, so that a server can use it too.',
};

/** @type {{ layer: string, bans: ImportBan[] }[]} */
const layers = [
  {
    layer: 'core',
    bans: [banLayers('core', ['platform', 'state', 'ui', 'i18n']), svelteAndStorage],
  },
  { layer: 'platform', bans: [banLayers('platform', ['state', 'ui', 'i18n'])] },
  { layer: 'state', bans: [banLayers('state', ['ui', 'i18n'])] },
  { layer: 'ui', bans: [] },
  { layer: 'i18n', bans: [banLayers('i18n', ['platform', 'state', 'ui'])] },
].map(({ layer, bans }) => ({ layer, bans: [...bans, sourceRoot] }));

const htmlProperties = [
  'innerHTML',
  'outerHTML',
  'insertAdjacentHTML',
  'setHTMLUnsafe',
  'createContextualFragment',
  'srcdoc',
];
const htmlMessage = 'User text is always plain text. Build elements instead of HTML.';
const htmlNames = `/^(${htmlProperties.join('|')})$/i`;

// These options are repeated per layer, because a later configuration replaces them as a whole.
const forbiddenSyntax = [
  {
    selector: 'MemberExpression[object.property.name="document"][property.name=/^write(ln)?$/]',
    message: htmlMessage,
  },
  {
    selector: `:matches(${[
      'CallExpression[callee.property.name="setAttribute"][arguments.0.value=/^(style|srcdoc)$/i]',
      'CallExpression[callee.property.name="setAttributeNS"][arguments.1.value=/^(style|srcdoc)$/i]',
    ].join(', ')})`,
    message: 'The Content Security Policy blocks style attributes, and srcdoc is HTML.',
  },
  {
    selector: `:matches(Property[key.name=${htmlNames}], Property[key.value=${htmlNames}])`,
    message: htmlMessage,
  },
  {
    selector: `:matches(SvelteAttribute, SvelteShorthandAttribute)[key.name=${htmlNames}]`,
    message: htmlMessage,
  },
  {
    selector: `SvelteDirective[kind="Binding"][key.name.name=${htmlNames}]`,
    message: htmlMessage,
  },
  {
    selector: ':matches(SvelteAttribute, SvelteShorthandAttribute)[key.name="style"]',
    message: 'The Content Security Policy blocks style attributes. Use a class or style:property.',
  },
  {
    selector: 'ImportExpression:not([source.type="Literal"])',
    message: 'Import a fixed path, so that the direction of dependencies can be checked.',
  },
];

/**
 * no-restricted-imports only sees import and export statements; this covers `import()` in code
 * and in types.
 *
 * @param {ImportBan} ban
 */
function banImportExpressions({ pattern, message }) {
  // A selector cannot contain a slash inside a regular expression.
  const source = `[source.value=/${pattern.replaceAll('/', '\\u002F')}/i]`;
  return { selector: `:matches(ImportExpression, TSImportType)${source}`, message };
}

// Part of the language or free of side effects, and also available on a server.
const globalsForCore = new Set([
  ...Object.keys(globals.builtin),
  'crypto',
  'structuredClone',
  'TextDecoder',
  'TextEncoder',
]);
const browserGlobals = [
  'globalThis',
  ...Object.keys(globals.browser).filter((name) => !globalsForCore.has(name)),
];

export default defineConfig(
  globalIgnores([
    'dist/',
    'coverage/',
    'test-results/',
    'playwright-report/',
    'blob-report/',
    'context/',
    'docs/',
    '.claude/',
  ]),
  js.configs.recommended,
  tseslint.configs.strict,
  svelte.configs.recommended,
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: tseslint.parser, svelteConfig } },
  },
  {
    files: ['src/**'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.{js,mjs,cjs,ts,mts,cts}', 'scripts/**', 'tests/**'],
    languageOptions: { globals: globals.node },
  },
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-properties': [
        'error',
        ...htmlProperties.map((property) => ({ property, message: htmlMessage })),
        { object: 'document', property: 'write', message: htmlMessage },
        { object: 'document', property: 'writeln', message: htmlMessage },
      ],
      'no-restricted-syntax': ['error', ...forbiddenSyntax],
    },
  },
  layers.map(({ layer, bans }) => ({
    files: [`src/${layer}/**`],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: bans.map(({ pattern, message }) => ({ regex: pattern, message })) },
      ],
      'no-restricted-syntax': ['error', ...forbiddenSyntax, ...bans.map(banImportExpressions)],
    },
  })),
  {
    files: ['src/**'],
    ignores: ['src/main.ts', ...layers.map(({ layer }) => `src/${layer}/**`)],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Program',
          message: 'Put this in a layer. Elsewhere, the direction of dependencies is not checked.',
        },
      ],
    },
  },
  {
    files: ['src/core/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...browserGlobals.map((name) => ({ name, message: 'core does not use the browser.' })),
      ],
    },
  },
  {
    files: ['src/core/**/*.svelte', 'src/core/**/*.svelte.*'],
    rules: {
      'no-restricted-syntax': ['error', { selector: 'Program', message: svelteAndStorage.message }],
    },
  },
);
