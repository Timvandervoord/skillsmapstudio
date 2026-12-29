import { describe, expect, it } from 'vitest';
import { bakery, deepFreeze, ids, open, testId } from './fixtures/bakery';
import { createScale, levelId } from './fixtures/scale';
import {
  addLevel,
  countLevelUse,
  countNewOnLowestLevel,
  countRankChanges,
  moveLevel,
  removeLevel,
  updateLevel,
} from './level-operations';

const [none, some, all] = bakery.levels;
const extra = { id: ids.unused, name: 'Extra', taskDescription: '', personDescription: '' };

describe('addLevel', () => {
  it.each([
    [0, [extra, none, some, all]],
    [1, [none, extra, some, all]],
    [3, [none, some, all, extra]],
  ])('adds at rank %i and leaves everything else alone', (rank, levels) => {
    expect(open(addLevel(bakery, { id: ids.unused, name: 'Extra' }, rank))).toEqual({
      ...bakery,
      levels,
    });
  });

  it('keeps the descriptions', () => {
    const level = { ...extra, taskDescription: 'Task', personDescription: 'Person' };
    expect(open(addLevel(bakery, level, 1)).levels[1]).toEqual(level);
  });

  it('refuses a wrong name and a twelfth level', () => {
    expect(addLevel(bakery, { ...extra, name: ' ' }, 0)).toEqual({
      ok: false,
      error: { code: 'blank-name', field: 'name' },
    });
    let map = bakery;
    for (let number = 1000; map.levels.length < 11; number++) {
      map = open(addLevel(map, { id: testId(number), name: 'Level' }, 1));
    }
    expect(addLevel(map, extra, 0)).toEqual({ ok: false, error: { code: 'too-many' } });
  });

  it('throws for a wrong rank or id', () => {
    for (const rank of [-1, 4, 1.5, NaN]) {
      expect(() => addLevel(bakery, extra, rank)).toThrow(RangeError);
    }
    expect(() => addLevel(bakery, { ...extra, id: ids.baker }, 0)).toThrow('taken');
    expect(() => addLevel(bakery, { ...extra, id: 'new' }, 0)).toThrow('UUID');
  });
});

describe('updateLevel', () => {
  it('changes only the given fields', () => {
    expect(open(updateLevel(bakery, ids.some, { name: 'Bit' }))).toEqual({
      ...bakery,
      levels: [none, { ...some, name: 'Bit' }, all],
    });
    expect(open(updateLevel(bakery, ids.some, extra)).levels[1]).toEqual({
      ...extra,
      id: ids.some,
    });
  });

  it('refuses wrong texts', () => {
    expect(updateLevel(bakery, ids.some, { name: '' })).toEqual({
      ok: false,
      error: { code: 'blank-name', field: 'name' },
    });
    expect(updateLevel(bakery, ids.some, { personDescription: 'x'.repeat(5001) })).toEqual({
      ok: false,
      error: { code: 'text-too-long', field: 'personDescription' },
    });
  });
});

describe('moveLevel', () => {
  it.each([
    [0, [all, none, some]],
    [1, [none, all, some]],
    [2, [none, some, all]],
  ])('moves to rank %i and leaves ratings and outcomes alone', (rank, levels) => {
    expect(open(moveLevel(bakery, ids.all, rank))).toEqual({ ...bakery, levels });
  });

  it('throws for a rank that does not exist', () => {
    expect(() => moveLevel(bakery, ids.all, 3)).toThrow(RangeError);
    expect(() => countRankChanges(bakery, ids.all, 3)).toThrow(RangeError);
  });
});

describe('removeLevel', () => {
  const unusedLevel = deepFreeze({
    ...bakery,
    levels: [none, some, extra, all].flatMap((l) => l ?? []),
  });

  it('removes a level that nothing uses', () => {
    expect(open(removeLevel(unusedLevel, ids.unused))).toEqual(bakery);
    expect(open(removeLevel(unusedLevel, ids.unused, ids.none))).toEqual(bakery);
  });

  it('asks for a replacement when a rating or learning outcome uses the level', () => {
    const inUse = { ok: false, error: { code: 'level-in-use' } };
    expect(removeLevel(bakery, ids.some)).toEqual(inUse);
    const onlyRatings = deepFreeze({
      ...bakery,
      skills: bakery.skills.map((skill) => ({ ...skill, outcomes: [] })),
    });
    expect(removeLevel(onlyRatings, ids.some)).toEqual(inUse);
    const onlyOutcomes = deepFreeze({ ...bakery, roles: [] });
    expect(removeLevel(onlyOutcomes, ids.some)).toEqual(inUse);
  });

  it.each([ids.none, ids.all])('moves everything to the replacement %s', (replacement) => {
    const map = open(removeLevel(bakery, ids.some, replacement));
    expect(map.levels).toEqual([none, all]);
    expect(map.skills.map(({ outcomes }) => outcomes.map(({ levelId }) => levelId))).toEqual([
      [replacement, ids.all],
      [replacement],
      [],
    ]);
    expect(map.roles.map(({ ratings }) => ratings)).toEqual([
      {
        current: { [ids.baking]: replacement, [ids.selling]: ids.none },
        desired: { [ids.baking]: ids.all, [ids.selling]: replacement },
      },
      { current: { [ids.selling]: replacement }, desired: {} },
    ]);
  });

  it('leaves an outcome without a level alone', () => {
    const map = deepFreeze({
      ...bakery,
      skills: bakery.skills.map((skill) => ({
        ...skill,
        outcomes: skill.outcomes.map((outcome) => ({ ...outcome, levelId: null })),
      })),
    });
    expect(open(removeLevel(map, ids.some, ids.all)).skills).toEqual(map.skills);
  });

  it('keeps two levels, also with a replacement', () => {
    const map = open(removeLevel(bakery, ids.some, ids.all));
    const tooFew = { ok: false, error: { code: 'too-few' } };
    expect(removeLevel(map, ids.none)).toEqual(tooFew);
    expect(removeLevel(map, ids.none, ids.all)).toEqual(tooFew);
  });

  it('throws for a replacement by itself or by something that is not a level', () => {
    expect(() => removeLevel(bakery, ids.some, ids.some)).toThrow('itself');
    expect(() => removeLevel(bakery, ids.some, ids.baker)).toThrow('does not have this level');
  });
});

describe('countLevelUse', () => {
  it.each([
    [ids.none, { ratings: 1, outcomes: 0 }],
    [ids.some, { ratings: 3, outcomes: 2 }],
    [ids.all, { ratings: 1, outcomes: 1 }],
  ])('counts for %s', (levelId, expected) => {
    expect(countLevelUse(bakery, levelId)).toEqual(expected);
  });
});

describe('countRankChanges', () => {
  it.each([
    [ids.none, 0, { ratings: 0, outcomes: 0 }],
    [ids.none, 1, { ratings: 4, outcomes: 2 }],
    [ids.none, 2, { ratings: 5, outcomes: 3 }],
    [ids.all, 1, { ratings: 4, outcomes: 3 }],
    [ids.all, 0, { ratings: 5, outcomes: 3 }],
  ])('counts for moving %s to rank %i', (levelId, rank, expected) => {
    expect(countRankChanges(bakery, levelId, rank)).toEqual(expected);
  });
});

describe('countNewOnLowestLevel', () => {
  /** One outcome at rank 0, two at rank 1, four at the highest rank, and one without a level. */
  const createMap = (levelCount: number) => {
    const highest = levelCount - 1;
    const onHighest = ['e', 'f', 'g', 'h'].map((title): [string, number] => [title, highest]);
    const lowOutcomes: [string, number | null][] = [
      ['a', 0],
      ['b', 1],
      ['c', null],
    ];
    return createScale(levelCount, [
      { current: null, desired: null, outcomes: lowOutcomes },
      { current: 1, desired: 0, outcomes: [['d', 1], ...onHighest] },
    ]);
  };
  const countForMove = (levelCount: number, from: number, to: number) => {
    const map = createMap(levelCount);
    return countNewOnLowestLevel(map, open(moveLevel(map, levelId(from), to)));
  };
  const countForRemoval = (levelCount: number, rank: number, replacement?: number) => {
    const map = createMap(levelCount);
    const replacementId = replacement === undefined ? undefined : levelId(replacement);
    return countNewOnLowestLevel(map, open(removeLevel(map, levelId(rank), replacementId)));
  };

  // On a scale of 2, rank 1 is also the highest rank, so it has six outcomes.
  it.each([
    ['the lowest level up', 2, 0, 1, 6],
    ['the highest level to the bottom', 2, 1, 0, 6],
    ['the lowest level up', 3, 0, 1, 2],
    ['the lowest level to the top', 3, 0, 2, 2],
    ['the highest level to the bottom', 3, 2, 0, 4],
    ['levels above the lowest', 3, 1, 2, 0],
    ['the lowest level up', 11, 0, 1, 2],
    ['the lowest level to the top', 11, 0, 10, 2],
    ['the highest level to the bottom', 11, 10, 0, 4],
    ['a level without outcomes to the bottom', 11, 5, 0, 0],
    ['levels above the lowest', 11, 10, 1, 0],
    ['nothing', 11, 0, 0, 0],
  ])('counts for moving %s, with %i levels', (_, levelCount, from, to, expected) => {
    expect(countForMove(levelCount, from, to)).toBe(expected);
  });

  it.each([
    // The outcome of the removed level was on the lowest level already, wherever it goes.
    ['the lowest by the next one', 3, 0, 1, 2],
    ['the lowest by the highest', 3, 0, 2, 2],
    ['a level by the lowest', 3, 1, 0, 2],
    ['the highest by the lowest', 3, 2, 0, 4],
    ['a level by a higher one', 3, 1, 2, 0],
    ['the lowest by the next one', 11, 0, 1, 2],
    ['the highest by the lowest', 11, 10, 0, 4],
    ['the highest by another one', 11, 10, 5, 0],
  ])('counts for replacing %s, with %i levels', (_, levelCount, rank, replacement, expected) => {
    expect(countForRemoval(levelCount, rank, replacement)).toBe(expected);
  });

  it('counts for removing a level that nothing uses', () => {
    expect(countForRemoval(11, 5)).toBe(0);
    const map = open(addLevel(bakery, { id: ids.unused, name: 'Extra' }, 0));
    // The outcomes of `some` are not on the lowest level yet: `none` becomes that.
    expect(countNewOnLowestLevel(map, open(removeLevel(map, ids.unused)))).toBe(0);
    const unusedLowest = deepFreeze({ ...bakery, roles: [] });
    const result = open(removeLevel(unusedLowest, ids.none));
    expect(countNewOnLowestLevel(unusedLowest, result)).toBe(2);
  });
});

it('throws for a level that does not exist', () => {
  const missing = 'The mapping does not have this level';
  expect(() => updateLevel(bakery, ids.unused, {})).toThrow(missing);
  expect(() => moveLevel(bakery, ids.unused, 0)).toThrow(missing);
  expect(() => removeLevel(bakery, ids.unused)).toThrow(missing);
  expect(() => countLevelUse(bakery, ids.unused)).toThrow(missing);
  expect(() => countRankChanges(bakery, ids.unused, 0)).toThrow(missing);
});
