import { describe, expect, it } from 'vitest';
import { chooseLanguage, isLanguage } from './language';

describe('isLanguage', () => {
  it.each(['nl', 'en'])('knows %s', (value) => {
    expect(isLanguage(value)).toBe(true);
  });

  it.each(['de', 'NL', '', 'constructor', null, undefined, 1])('does not know %j', (value) => {
    expect(isLanguage(value)).toBe(false);
  });
});

describe('chooseLanguage', () => {
  it.each([
    [['nl'], 'nl'],
    [['nl-BE', 'en'], 'nl'],
    [['NL-nl'], 'nl'],
    [['en-GB', 'nl'], 'en'],
    [['de-DE', 'nl', 'en'], 'nl'],
    [['de', 'fr'], 'en'],
    [['nld'], 'en'],
    [[], 'en'],
  ])('chooses for %j', (preferred, expected) => {
    expect(chooseLanguage(preferred)).toBe(expected);
  });
});
