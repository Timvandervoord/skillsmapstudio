import { expect, it } from 'vitest';
import { bakery, ids } from '../core/fixtures/bakery';
import { createScale, levelId } from '../core/fixtures/scale';
import { limits } from '../core/limits';
import { translations } from '../i18n/index';
import { listRatingOptions, nameRating } from './describe-rating';

it.each([
  ['nl', '– nog niet ingeschat'],
  ['en', '– not rated yet'],
] as const)('offers in %s no rating first, and then every level', (language, unrated) => {
  expect(listRatingOptions(bakery.levels, translations[language].matrix)).toEqual([
    { value: '', label: unrated },
    { value: ids.none, label: '0 None' },
    { value: ids.some, label: '1 Some' },
    { value: ids.all, label: '2 All' },
  ]);
});

it.each([limits.minimumLevels, limits.levels])('offers all levels of a scale of %i', (count) => {
  const options = listRatingOptions(createScale(count, []).levels, translations.en.matrix);
  expect(options).toHaveLength(count + 1);
  expect(options.at(-1)).toEqual({
    value: levelId(count - 1),
    label: `${count - 1} Level ${count - 1}`,
  });
});

it.each([
  ['nl', 'current', 'Baking, <b>Baker</b>, huidig'],
  ['nl', 'desired', 'Baking, <b>Baker</b>, gewenst'],
  ['en', 'current', 'Baking, <b>Baker</b>, current'],
  ['en', 'desired', 'Baking, <b>Baker</b>, desired'],
] as const)('names a cell in %s that is %s', (language, side, name) => {
  const place = { skill: 'Baking', role: '<b>Baker</b>', side };
  expect(nameRating(place, translations[language].matrix)).toBe(name);
});
