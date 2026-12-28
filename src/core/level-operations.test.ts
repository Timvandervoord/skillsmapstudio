import { describe, expect, it } from 'vitest';
import { bakery, deepFreeze, ids, testId } from './fixtures/bakery';
import {
  addLevel,
  countLevelUse,
  countRankChanges,
  moveLevel,
  removeLevel,
  updateLevel,
} from './level-operations';
import type { OperationResult } from './operation';
import type { SkillsMap } from './schema';

function open(result: OperationResult): SkillsMap {
  if (!result.ok) throw new Error(result.error.code);
  return result.map;
}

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

it('throws for a level that does not exist', () => {
  const missing = 'The mapping does not have this level';
  expect(() => updateLevel(bakery, ids.unused, {})).toThrow(missing);
  expect(() => moveLevel(bakery, ids.unused, 0)).toThrow(missing);
  expect(() => removeLevel(bakery, ids.unused)).toThrow(missing);
  expect(() => countLevelUse(bakery, ids.unused)).toThrow(missing);
  expect(() => countRankChanges(bakery, ids.unused, 0)).toThrow(missing);
});
