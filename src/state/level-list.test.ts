import { describe, expect, it } from 'vitest';
import { bakery, ids, testId } from '../core/fixtures/bakery';
import { createScale } from '../core/fixtures/scale';
import { findNewPlace, findNewRank, hasRatings, listFromHigh, listNewPlaces } from './level-list';

it('lists the levels from high to low, each with its rank', () => {
  const [none, some, all] = bakery.levels;
  expect(listFromHigh(bakery.levels)).toEqual([
    { level: all, rank: 2 },
    { level: some, rank: 1 },
    { level: none, rank: 0 },
  ]);
});

it.each([
  [0, 3, 'up', 1],
  [0, 3, 'down', undefined],
  [1, 3, 'up', 2],
  [1, 3, 'down', 0],
  [2, 3, 'up', undefined],
  [2, 3, 'down', 1],
  [10, 11, 'up', undefined],
] as const)('moves rank %i of %i %s to %s', (rank, count, direction, expected) => {
  expect(findNewRank(rank, count, direction)).toBe(expected);
});

describe('places for a new level', () => {
  it('lists every one from high to low, with the levels around it', () => {
    const places = listNewPlaces(bakery.levels).map(({ rank, above, below }) => [
      rank,
      above?.level.id,
      below?.level.id,
    ]);
    expect(places).toEqual([
      [3, undefined, ids.all],
      [2, ids.all, ids.some],
      [1, ids.some, ids.none],
      [0, ids.none, undefined],
    ]);
  });

  it.each([2, 6, 10])('has one more than the number of levels on a scale of %i', (count) => {
    expect(listNewPlaces(createScale(count, []).levels)).toHaveLength(count + 1);
  });

  it('finds the one below a level, or else the one at the top', () => {
    expect(findNewPlace(bakery.levels, ids.some)?.rank).toBe(1);
    expect(findNewPlace(bakery.levels, undefined)?.rank).toBe(3);
    // The level can be gone since the user chose the place.
    expect(findNewPlace(bakery.levels, testId(98))?.rank).toBe(3);
  });
});

it.each([
  ['a current one', { current: 0, desired: null }, true],
  ['a desired one', { current: null, desired: 1 }, true],
  ['none, but roles and skills', { current: null, desired: null }, false],
])('finds ratings in a mapping with %s', (_, plan, expected) => {
  expect(hasRatings(createScale(2, [plan]))).toBe(expected);
});
