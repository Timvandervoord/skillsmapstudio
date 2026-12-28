import { describe, expect, it } from 'vitest';
import { bakery, ids } from './fixtures/bakery';
import { createScale, roleA, roleB, type SkillPlan } from './fixtures/scale';
import type { SkillsMap } from './schema';
import { buildProfile, type SkillsProfile } from './skills-profile';

/** Leaves out what makes an expected value hard to read. */
function summarise({ skills }: SkillsProfile) {
  return skills.map(({ level, outcomes, outcomesWithoutLevel }) => ({
    rank: level?.rank ?? null,
    outcomes: outcomes.map(({ outcome }) => outcome.title),
    without: outcomesWithoutLevel.map(({ title }) => title),
  }));
}

function profileOf(levelCount: number, skill: SkillPlan) {
  return summarise(buildProfile(createScale(levelCount, [skill]), roleA));
}

const outcomes: SkillPlan['outcomes'] = [
  ['three', 3],
  ['none', null],
  ['two', 2],
  ['zero', 0],
  ['also two', 2],
  ['one', 1],
];

it('contains everything that a screen needs, in the order of the mapping', () => {
  const [none, some] = bakery.levels;
  const [baking, selling, cleaning] = bakery.skills;
  const [baker] = bakery.roles;
  expect(buildProfile(bakery, ids.baker, 'current')).toEqual({
    role: baker,
    side: 'current',
    skills: [
      {
        skill: baking,
        level: { level: some, rank: 1 },
        outcomes: [{ outcome: baking?.outcomes[0], level: some, rank: 1 }],
        outcomesWithoutLevel: [],
      },
      {
        skill: selling,
        level: { level: none, rank: 0 },
        outcomes: [],
        outcomesWithoutLevel: [],
      },
      { skill: cleaning, level: null, outcomes: [], outcomesWithoutLevel: [] },
    ],
  });
});

it('uses the desired ratings by default', () => {
  expect(buildProfile(bakery, ids.baker)).toEqual(buildProfile(bakery, ids.baker, 'desired'));
  expect(buildProfile(bakery, ids.baker).side).toBe('desired');
});

describe('learning outcomes', () => {
  it('go up to and including the rank of the role, from low to high', () => {
    expect(profileOf(6, { current: null, desired: 2, outcomes })).toEqual([
      { rank: 2, outcomes: ['zero', 'one', 'two', 'also two'], without: ['none'] },
    ]);
  });

  it('include one on the lowest level at rank 0', () => {
    expect(profileOf(6, { current: null, desired: 0, outcomes })).toEqual([
      { rank: 0, outcomes: ['zero'], without: ['none'] },
    ]);
  });

  it('are absent for a skill without a rating, also those without a level', () => {
    expect(profileOf(6, { current: 5, desired: null, outcomes })).toEqual([
      { rank: null, outcomes: [], without: [] },
    ]);
  });
});

it.each([2, 11])('works with %i levels', (count) => {
  const top = count - 1;
  const skill: SkillPlan = {
    current: null,
    desired: top,
    outcomes: [
      ['top', top],
      ['low', 0],
    ],
  };
  expect(profileOf(count, skill)).toEqual([{ rank: top, outcomes: ['low', 'top'], without: [] }]);
});

it('works without skills and without ratings', () => {
  expect(buildProfile(createScale(2, []), roleA).skills).toEqual([]);
  const map = createScale(6, [{ current: 1, desired: 1, outcomes }]);
  expect(summarise(buildProfile(map, roleB))).toEqual([{ rank: null, outcomes: [], without: [] }]);
});

it('throws for a role or level that does not exist', () => {
  expect(() => buildProfile(bakery, ids.baking)).toThrow('does not have this role');
  const broken: SkillsMap = { ...bakery, levels: [] };
  expect(() => buildProfile(broken, ids.baker)).toThrow('does not have this level');
});
