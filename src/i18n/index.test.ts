import { expect, it } from 'vitest';
import { languages } from '../core/language';
import type { Texts } from './en';
import { translations } from './index';

function listTexts(value: unknown): unknown[] {
  return typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(listTexts)
    : [value];
}

it.each(languages)('has no empty texts in %s', (language) => {
  const texts = listTexts(translations[language]);
  expect(texts.length).toBeGreaterThan(0);
  expect(texts.filter((text) => typeof text !== 'string' || text.trim() === '')).toEqual([]);
});

it('makes a missing text a type error, which `npm run typecheck` guards', () => {
  // @ts-expect-error: every text except the label is missing
  const incomplete: Texts['menu'] = { label: 'Menu' };
  expect(incomplete).toBeDefined();
});
