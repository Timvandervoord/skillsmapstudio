import { describe, expect, it } from 'vitest';
import { bakery, ids, testId } from '../core/fixtures/bakery';
import { createScale, roleA, type SkillPlan } from '../core/fixtures/scale';
import { analyseGap } from '../core/gap-analysis';
import { translations } from '../i18n/index';
import {
  describeComparison,
  describeEnd,
  describeNoGaps,
  describeSide,
  describeTotals,
  nameRoles,
} from './describe-gap';

function analyse(skills: SkillPlan[]) {
  const map = createScale(6, skills);
  const result = analyseGap(
    map,
    { roleId: roleA, side: 'current' },
    { roleId: roleA, side: 'desired' },
  );
  if (!result.ok) throw new Error(result.error.code);
  return result.analysis;
}

const met = { current: 2, desired: 2 };
const gapOf = (size: number) => ({ current: 0, desired: size });
const unrated = { current: null, desired: 3 };

it.each<['nl' | 'en', SkillPlan[], string, string]>([
  ['nl', [met], 'Totale gap: 0 niveaus', 'Alle skills zijn ingeschat.'],
  [
    'nl',
    [gapOf(1), unrated],
    'Totale gap: 1 niveau',
    '1 skill is nog niet ingeschat en telt niet mee.',
  ],
  [
    'nl',
    [gapOf(2), gapOf(1), unrated, unrated],
    'Totale gap: 3 niveaus',
    '2 skills zijn nog niet ingeschat en tellen niet mee.',
  ],
  // Without a rating there is no gap of 0.
  [
    'nl',
    [unrated],
    'Totale gap: nog niet bekend',
    'Geen enkele skill is aan beide kanten ingeschat.',
  ],
  ['en', [met], 'Total gap: 0 levels', 'All skills are rated.'],
  ['en', [gapOf(1), unrated], 'Total gap: 1 level', '1 skill is not rated yet and does not count.'],
  [
    'en',
    [gapOf(3), unrated, unrated],
    'Total gap: 3 levels',
    '2 skills are not rated yet and do not count.',
  ],
  ['en', [unrated], 'Total gap: not known yet', 'No skill is rated on both sides.'],
])('gives the totals in %s of %j', (language, skills, total, ratings) => {
  expect(describeTotals(analyse(skills), translations[language].gapAnalysis)).toEqual({
    total,
    ratings,
  });
});

it('explains why there are no learning outcomes, only without a gap', () => {
  const texts = translations.en.gapAnalysis;
  expect(describeNoGaps(analyse([gapOf(1), unrated]), texts)).toBeUndefined();
  expect(describeNoGaps(analyse([met, unrated]), texts)).toBe(texts.noGaps);
  expect(describeNoGaps(analyse([unrated]), texts)).toBe(texts.missingUnknown);
});

describe('nameRoles', () => {
  const [baker, seller] = bakery.roles;
  if (!baker || !seller) throw new Error('The bakery has two roles');

  it('keeps names that are different', () => {
    expect([...nameRoles(bakery.roles)]).toEqual([
      [baker.id, 'Baker'],
      [seller.id, 'Seller'],
    ]);
  });

  it('numbers the roles with the same name', () => {
    const roles = [baker, seller, { ...baker, id: testId(43) }];
    expect([...nameRoles(roles).values()]).toEqual(['Baker (1)', 'Seller', 'Baker (2)']);
  });

  it('skips numbers that are part of another name', () => {
    const list = (...names: string[]) =>
      names.map((name, index) => ({ ...baker, id: testId(50 + index), name }));
    expect([...nameRoles(list('Baker', 'Baker', 'Baker (1)')).values()]).toEqual([
      'Baker (2)',
      'Baker (3)',
      'Baker (1)',
    ]);
    // The numbers that this gives do not collide with each other either.
    const names = [...nameRoles(list('A', 'A (1)', 'A', 'A (1)', 'A (1) (1)')).values()];
    expect(new Set(names).size).toBe(5);
  });
});

it.each([
  ['nl', 'current', 'Baker, huidig'],
  ['nl', 'desired', 'Baker, gewenst'],
  ['en', 'desired', 'Baker, desired'],
] as const)('names a side in %s that is %s', (language, side, text) => {
  expect(describeSide('Baker', side, translations[language].matrix)).toBe(text);
});

it.each([
  ['nl', 'Van, huidig', 'Naar, gewenst'],
  ['en', 'From, current', 'To, desired'],
] as const)('names in %s the lines of the chart', (language, from, to) => {
  const texts = translations[language];
  expect(describeEnd('from', 'current', texts)).toBe(from);
  expect(describeEnd('to', 'desired', texts)).toBe(to);
});

it.each([
  ['nl', ['Van: Baker, huidig.', 'Naar: Seller, gewenst.']],
  ['en', ['From: Baker, current.', 'To: Seller, desired.']],
] as const)('names both sides of a comparison in %s', (language, names) => {
  const from = { roleId: ids.baker, side: 'current' } as const;
  const to = { roleId: ids.seller, side: 'desired' } as const;
  expect(describeComparison(bakery.roles, { from, to }, translations[language])).toEqual(names);
});
