import { expect, it } from 'vitest';
import { bakery, ids } from '../core/fixtures/bakery';
import { translations } from '../i18n/index';
import { describeLevel, listLevelOptions } from './describe-level';

const texts = translations.en.specification;

it('names a level with its position', () => {
  expect(describeLevel(bakery, ids.none, texts)).toBe('0 None');
  expect(describeLevel(bakery, ids.all, texts)).toBe('2 All');
  expect(describeLevel(bakery, null, texts)).toBe(texts.noLevel);
});

const possible = [
  { value: '', label: texts.noLevel },
  { value: ids.some, label: '1 Some' },
  { value: ids.all, label: '2 All' },
];

it.each([null, ids.some])('offers no level and every level except the lowest for %s', (levelId) => {
  expect(listLevelOptions(bakery, levelId, texts)).toEqual(possible);
});

it('shows the lowest level only when it is the current one, and never as a choice', () => {
  const [none, ...others] = possible;
  expect(listLevelOptions(bakery, ids.none, texts)).toEqual([
    none,
    { value: ids.none, label: '0 None', disabled: true },
    ...others,
  ]);
});
