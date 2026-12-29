import { describe, expect, it } from 'vitest';
import { bakery, deepFreeze, ids, open } from './fixtures/bakery';
import { createScale, roleA, roleB, type SkillPlan } from './fixtures/scale';
import { workshop, workshopIds } from './fixtures/workshop';
import {
  analyseGap,
  chooseSides,
  type GapAnalysis,
  type GapSide,
  sortSkillGaps,
} from './gap-analysis';
import { clearRating } from './role-operations';
import type { SkillsMap } from './schema';
import { parseSkillsMap, serialiseSkillsMap } from './skills-map-file';

const current: GapSide = { roleId: roleA, side: 'current' };
const desired: GapSide = { roleId: roleA, side: 'desired' };

function analyse(map: SkillsMap, from = current, to = desired): GapAnalysis {
  const result = analyseGap(map, from, to);
  if (!result.ok) throw new Error(result.error.code);
  return result.analysis;
}

/** Leaves out what makes an expected value hard to read. */
function summarise({ skills }: GapAnalysis) {
  return skills.map(({ from, to, status, gap, missingOutcomes, outcomesWithoutLevel }) => ({
    from: from?.rank ?? null,
    to: to?.rank ?? null,
    status,
    gap,
    missing: missingOutcomes.map(({ outcome }) => outcome.title),
    without: outcomesWithoutLevel.map(({ title }) => title),
  }));
}

describe('the table of statuses in docs/ontwerp.md, chapter 5', () => {
  const anything = [null, 0, 1, 2, 3, 4, 5];

  it.each<[number | null, number | null, string, number | null]>([
    ...anything.map((to): [null, number | null, string, null] => [null, to, 'unrated', null]),
    ...anything.map((from): [number | null, null, string, null] => [from, null, 'unrated', null]),
    [2, 4, 'gap', 2],
    [3, 3, 'met', 0],
    [4, 2, 'surplus', 0],
    [0, 0, 'met', 0],
  ])('from %j to %j is %s, with gap %j', (from, to, status, gap) => {
    const analysis = analyse(createScale(6, [{ current: from, desired: to }]));
    expect(summarise(analysis)).toEqual([{ from, to, status, gap, missing: [], without: [] }]);
    expect(analysis.totalGap).toBe(gap ?? 0);
    expect(analysis.unratedCount).toBe(status === 'unrated' ? 1 : 0);
  });
});

describe('chooseSides, by the table in docs/ontwerp.md, chapter 5', () => {
  it('compares now and later for the same role', () => {
    const sides = {
      from: { roleId: ids.baker, side: 'current' },
      to: { roleId: ids.baker, side: 'desired' },
    };
    expect(chooseSides(bakery, ids.baker, ids.baker)).toEqual(sides);
  });

  it('compares the current ratings of one role with the desired ones of another', () => {
    expect(chooseSides(bakery, ids.baker, ids.seller)).toEqual({
      from: { roleId: ids.baker, side: 'current' },
      to: { roleId: ids.seller, side: 'desired' },
    });
  });

  it('uses the desired ratings of the first role when it has no current ones at all', () => {
    const place = { roleId: ids.seller, skillId: ids.selling, side: 'current' } as const;
    const map = deepFreeze(open(clearRating(bakery, place)));
    expect(chooseSides(map, ids.seller, ids.baker)).toEqual({
      from: { roleId: ids.seller, side: 'desired' },
      to: { roleId: ids.baker, side: 'desired' },
    });
    expect(chooseSides(map, ids.seller, ids.seller).from.side).toBe('current');
  });

  it('throws for a role that does not exist', () => {
    expect(() => chooseSides(bakery, ids.unused, ids.baker)).toThrow('does not have this role');
    expect(() => chooseSides(bakery, ids.baker, ids.unused)).toThrow('does not have this role');
  });
});

describe('analyseGap', () => {
  it('contains everything that a screen needs, in the order of the mapping', () => {
    const [none, some, all] = bakery.levels;
    const [baking, selling, cleaning] = bakery.skills;
    const [baker] = bakery.roles;
    const from: GapSide = { roleId: ids.baker, side: 'current' };
    const to: GapSide = { roleId: ids.baker, side: 'desired' };
    expect(analyse(bakery, from, to)).toEqual({
      from: { role: baker, side: 'current' },
      to: { role: baker, side: 'desired' },
      skills: [
        {
          skill: baking,
          from: { level: some, rank: 1 },
          to: { level: all, rank: 2 },
          status: 'gap',
          gap: 1,
          missingOutcomes: [{ outcome: baking?.outcomes[1], level: all, rank: 2 }],
          outcomesWithoutLevel: [],
        },
        {
          skill: selling,
          from: { level: none, rank: 0 },
          to: { level: some, rank: 1 },
          status: 'gap',
          gap: 1,
          missingOutcomes: [{ outcome: selling?.outcomes[0], level: some, rank: 1 }],
          outcomesWithoutLevel: [],
        },
        {
          skill: cleaning,
          from: null,
          to: null,
          status: 'unrated',
          gap: null,
          missingOutcomes: [],
          outcomesWithoutLevel: [],
        },
      ],
      totalGap: 2,
      unratedCount: 1,
    });
  });

  const outcomes: SkillPlan['outcomes'] = [
    ['four', 4],
    ['none', null],
    ['three', 3],
    ['five', 5],
    ['two', 2],
    ['also three', 3],
    ['zero', 0],
  ];

  it('misses outcomes above the first rank, up to and including the second', () => {
    expect(summarise(analyse(createScale(6, [{ current: 2, desired: 4, outcomes }])))).toEqual([
      {
        from: 2,
        to: 4,
        status: 'gap',
        gap: 2,
        missing: ['three', 'also three', 'four'],
        without: ['none'],
      },
    ]);
  });

  it('never misses an outcome on the lowest level', () => {
    const [skill] = summarise(analyse(createScale(6, [{ current: 0, desired: 2, outcomes }])));
    expect(skill?.missing).toEqual(['two']);
  });

  it.each<[number | null, number | null]>([
    [3, 3],
    [4, 2],
    [null, 4],
    [2, null],
  ])('has no outcomes from %j to %j, also none without a level', (from, to) => {
    const map = createScale(6, [{ current: from, desired: to, outcomes }]);
    expect(summarise(analyse(map))[0]).toMatchObject({ missing: [], without: [] });
  });

  it('does not subtract a surplus from the total', () => {
    const map = createScale(6, [
      { current: 5, desired: 1 },
      { current: 1, desired: 3 },
      { current: null, desired: 5 },
    ]);
    expect(analyse(map)).toMatchObject({ totalGap: 2, unratedCount: 1 });
  });

  it.each([2, 11])('works with %i levels', (count) => {
    const top = count - 1;
    const map = createScale(count, [{ current: 0, desired: top, outcomes: [['top', top]] }]);
    expect(analyse(map)).toMatchObject({
      totalGap: top,
      skills: [{ gap: top, missingOutcomes: [{ rank: top }] }],
    });
  });

  it('works without skills, and for a role without ratings', () => {
    expect(analyse(createScale(2, []))).toMatchObject({
      skills: [],
      totalGap: 0,
      unratedCount: 0,
    });
    const map = createScale(6, [
      { current: 0, desired: 0 },
      { current: 1, desired: 5 },
    ]);
    const analysis = analyse(map, current, { roleId: roleB, side: 'desired' });
    expect(analysis).toMatchObject({ totalGap: 0, unratedCount: 2 });
  });

  it('refuses to compare a side with itself', () => {
    for (const side of [current, desired]) {
      expect(analyseGap(createScale(2, []), side, { ...side })).toEqual({
        ok: false,
        error: { code: 'same-side' },
      });
    }
  });

  it('can compare the same kind of rating of two roles, and in any direction', () => {
    const map = createScale(6, [{ current: 1, desired: 3 }]);
    expect(analyse(map, current, { roleId: roleB, side: 'current' }).unratedCount).toBe(1);
    expect(analyse(map, desired, current).skills[0]?.status).toBe('surplus');
  });

  it('throws for a role that does not exist', () => {
    const unknown: GapSide = { roleId: ids.unused, side: 'current' };
    expect(() => analyseGap(bakery, unknown, unknown)).toThrow('does not have this role');
    const known: GapSide = { roleId: ids.baker, side: 'current' };
    expect(() => analyseGap(bakery, known, unknown)).toThrow('does not have this role');
  });
});

/*
 * A worked example to check by hand, with four levels (ranks 0 to 3).
 *
 * Skill | from | to | to - from | status  | gap | missing: from < rank <= to
 * ------|------|----|-----------|---------|-----|----------------------------------------------
 *   0   |  1   | 3  |  2        | gap     |  2  | ranks 2 and 3: C (2), D (2), A (3); not B (1)
 *   1   |  0   | 1  |  1        | gap     |  1  | rank 1: F; not E (0) and G (2); H has no level
 *   2   |  2   | 2  |  0        | met     |  0  | none, although I (2) exists
 *   3   |  3   | 1  | -2        | surplus |  0  | none, although J (2) exists
 *   4   |  -   | 3  |           | unrated |  -  | none, although K (1) exists
 *   5   |  2   | -  |           | unrated |  -  | none
 *
 * Total gap: 2 + 1 + 0 + 0 = 3. Not rated: skills 4 and 5, so 2.
 */
it('gives the outcomes of the worked example', () => {
  const map = createScale(4, [
    {
      current: 1,
      desired: 3,
      outcomes: [
        ['A', 3],
        ['B', 1],
        ['C', 2],
        ['D', 2],
      ],
    },
    {
      current: 0,
      desired: 1,
      outcomes: [
        ['E', 0],
        ['F', 1],
        ['G', 2],
        ['H', null],
      ],
    },
    { current: 2, desired: 2, outcomes: [['I', 2]] },
    { current: 3, desired: 1, outcomes: [['J', 2]] },
    { current: null, desired: 3, outcomes: [['K', 1]] },
    { current: 2, desired: null },
  ]);
  const analysis = analyse(map);
  expect(summarise(analysis)).toEqual([
    { from: 1, to: 3, status: 'gap', gap: 2, missing: ['C', 'D', 'A'], without: [] },
    { from: 0, to: 1, status: 'gap', gap: 1, missing: ['F'], without: ['H'] },
    { from: 2, to: 2, status: 'met', gap: 0, missing: [], without: [] },
    { from: 3, to: 1, status: 'surplus', gap: 0, missing: [], without: [] },
    { from: null, to: 3, status: 'unrated', gap: null, missing: [], without: [] },
    { from: 2, to: null, status: 'unrated', gap: null, missing: [], without: [] },
  ]);
  expect(analysis.totalGap).toBe(3);
  expect(analysis.unratedCount).toBe(2);
});

describe('the worked example in docs/plannen/mijlpaal-5.md', () => {
  const planner = workshopIds.planner;
  const unrated = { status: 'unrated', gap: null, missing: [], without: [] };
  const met = { status: 'met', gap: 0, missing: [], without: [] };

  it('is a file that opens without a warning', () => {
    expect(parseSkillsMap(serialiseSkillsMap(workshop))).toEqual({
      ok: true,
      map: workshop,
      warnings: [],
    });
  });

  it('compares a role now and later', () => {
    const { from, to } = chooseSides(workshop, planner, planner);
    const analysis = analyse(workshop, from, to);
    expect(summarise(analysis)).toEqual([
      {
        from: 2,
        to: 4,
        status: 'gap',
        gap: 2,
        missing: ['Solves complaints', 'Prevents complaints'],
        without: ['Knows the house rules'],
      },
      { from: 3, to: 3, ...met },
      { from: 4, to: 2, ...met, status: 'surplus' },
      { from: null, to: 3, ...unrated },
      { from: 0, to: 1, status: 'gap', gap: 1, missing: ['Places an order'], without: [] },
      { from: 0, to: 0, ...met },
    ]);
    expect(analysis).toMatchObject({ totalGap: 3, unratedCount: 1 });
  });

  it('compares the current role with a new role', () => {
    const { from, to } = chooseSides(workshop, planner, workshopIds.supervisor);
    const analysis = analyse(workshop, from, to);
    expect(summarise(analysis)).toEqual([
      {
        from: 2,
        to: 5,
        status: 'gap',
        gap: 3,
        missing: ['Solves complaints', 'Prevents complaints', 'Improves the procedure'],
        without: ['Knows the house rules'],
      },
      { from: 3, to: 4, status: 'gap', gap: 1, missing: ['Plans for a team'], without: [] },
      { from: 4, to: 4, ...met },
      { from: null, to: null, ...unrated },
      { from: 0, to: 0, ...met },
      { from: 0, to: 2, status: 'gap', gap: 2, missing: [], without: [] },
    ]);
    expect(analysis).toMatchObject({ totalGap: 6, unratedCount: 1 });
  });
});

describe('sortSkillGaps', () => {
  // The gaps are: unknown, 0 (surplus), 1, 3, 0 (met), 1, unknown.
  const { skills } = analyse(
    createScale(6, [
      { current: null, desired: 5 },
      { current: 4, desired: 2 },
      { current: 1, desired: 2 },
      { current: 1, desired: 4 },
      { current: 3, desired: 3 },
      { current: 0, desired: 1 },
      { current: 2, desired: null },
    ]),
  );
  const positions = (sorted: typeof skills) => sorted.map((skill) => skills.indexOf(skill));

  it('keeps the order of the skills', () => {
    expect(positions(sortSkillGaps(skills, 'skills'))).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('puts the largest gap first, keeps equal gaps in order, and unrated skills last', () => {
    deepFreeze(skills);
    expect(positions(sortSkillGaps(skills, 'gap'))).toEqual([3, 2, 5, 1, 4, 0, 6]);
    expect(sortSkillGaps([], 'gap')).toEqual([]);
  });
});
