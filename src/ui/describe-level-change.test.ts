import { describe, expect, it } from 'vitest';
import { bakery, ids } from '../core/fixtures/bakery';
import { languages } from '../core/language';
import { translations } from '../i18n/index';
import { listNewPlaces } from '../state/level-list';
import { describeLevelChange, explainNewPlace, listPlaceOptions } from './describe-level-change';

it.each([
  ['nl', 'added', '“<b>Top</b>” is toegevoegd met nummer 2. Aantal niveaus: 4.'],
  ['nl', 'moved', '“<b>Top</b>” heeft nu nummer 2. Aantal niveaus: 4.'],
  ['en', 'added', '“<b>Top</b>” was added with number 2. Number of levels: 4.'],
  ['en', 'moved', '“<b>Top</b>” now has number 2. Number of levels: 4.'],
] as const)('tells in %s which number a level has that was %s', (language, code, text) => {
  const change = { code, name: '<b>Top</b>', rank: 2, count: 4 };
  expect(describeLevelChange(change, translations[language].levelList)).toBe(text);
});

it.each([
  ['nl', '“Top” is verwijderd. Aantal niveaus: 3.'],
  ['en', '“Top” was removed. Number of levels: 3.'],
] as const)('tells in %s how many levels remain', (language, text) => {
  const change = { code: 'removed', name: 'Top', count: 3 } as const;
  expect(describeLevelChange(change, translations[language].levelList)).toBe(text);
});

it.each([
  [
    'nl',
    [
      ['', 'Bovenaan, boven 2 All'],
      [ids.all, 'Tussen 2 All en 1 Some'],
      [ids.some, 'Tussen 1 Some en 0 None'],
      [ids.none, 'Onderaan, onder 0 None'],
    ],
  ],
  [
    'en',
    [
      ['', 'At the top, above 2 All'],
      [ids.all, 'Between 2 All and 1 Some'],
      [ids.some, 'Between 1 Some and 0 None'],
      [ids.none, 'At the bottom, below 0 None'],
    ],
  ],
] as const)('names in %s the levels around every place', (language, expected) => {
  const options = listPlaceOptions(bakery.levels, translations[language].levelList);
  expect(options.map(({ value, label }) => [value, label])).toEqual(expected);
});

describe.each(languages)('the explanation of a place in %s', (language) => {
  const { newPlace } = translations[language].levelList;
  const explain = (hasRatings: boolean) =>
    listNewPlaces(bakery.levels).map((place) =>
      explainNewPlace(
        place,
        { count: bakery.levels.length, hasRatings },
        translations[language].levelList,
      ),
    );

  it('is not there at the top, where nothing changes', () => {
    expect(explain(true)[0]).toBeUndefined();
    expect(explain(false)[0]).toBeUndefined();
  });

  it('counts the levels above it, and tells at the bottom that it becomes the lowest', () => {
    expect(explain(false).slice(1)).toEqual([
      `1 ${newPlace.higherNumber.one}`,
      `2 ${newPlace.higherNumber.other}`,
      `${newPlace.lowest} 3 ${newPlace.higherNumber.other}`,
    ]);
  });

  it('tells about ratings and gaps only when there are ratings', () => {
    const expected = explain(false).map((text) => text && `${text} ${newPlace.effect}`);
    expect(explain(true)).toEqual(expected);
  });
});
