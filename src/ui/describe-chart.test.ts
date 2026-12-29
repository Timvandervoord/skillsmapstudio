import { expect, it } from 'vitest';
import { testId } from '../core/fixtures/bakery';
import { workshop, workshopIds } from '../core/fixtures/workshop';
import { analyseGap, type GapSide } from '../core/gap-analysis';
import { listProfileRatings } from '../core/radar-chart';
import type { RatingSide } from '../core/role-operations';
import type { SkillsMap } from '../core/schema';
import { buildProfile } from '../core/skills-profile';
import { translations } from '../i18n/index';
import { describeGapChart, describeProfileChart, describeSelection } from './describe-chart';

const { planner, supervisor } = workshopIds;

function describeGap(map: SkillsMap, language: 'nl' | 'en', count = map.skills.length) {
  const from: GapSide = { roleId: planner, side: 'current' };
  const to: GapSide = { roleId: supervisor, side: 'desired' };
  const result = analyseGap(map, from, to);
  if (!result.ok) throw new Error(result.error.code);
  const skills = result.analysis.skills.slice(0, count);
  return describeGapChart(map, { from, to }, skills, translations[language]);
}

function describeProfile(
  map: SkillsMap,
  side: RatingSide,
  language: 'nl' | 'en',
  count = map.skills.length,
) {
  const profile = buildProfile(map, planner, side);
  const skills = listProfileRatings(profile).slice(0, count);
  return describeProfileChart(map, profile, skills, translations[language]);
}

it('describes a chart that compares two sides', () => {
  const { content, description } = describeGap(workshop, 'en');
  expect(content).toMatchObject({
    title: 'Workshop',
    from: 'From, current: Planner',
    to: 'To, desired: Supervisor',
    selection: undefined,
    levelsHeading: 'Levels',
    unrated: 'not rated yet',
    levels: workshop.levels,
  });
  expect(content.skills.map(({ skill }) => skill)).toEqual(workshop.skills);
  expect(description).toBe(
    'Compares the level for each skill. From, current: Planner. To, desired: Supervisor. ' +
      '6 of 6 skills. A line has a gap at a skill that is not rated yet.',
  );
});

it.each([
  ['nl', 'desired', { from: undefined, to: 'Gewenst: Planner' }, 'Gewenst: Planner'],
  ['nl', 'current', { from: 'Huidig: Planner', to: undefined }, 'Huidig: Planner'],
  ['en', 'desired', { from: undefined, to: 'Desired: Planner' }, 'Desired: Planner'],
] as const)('describes in %s one line that is %s', (language, side, ends, name) => {
  const { content, description } = describeProfile(workshop, side, language);
  expect({ from: content.from, to: content.to }).toEqual(ends);
  expect(description).toBe(
    {
      nl: `Toont het niveau per skill. ${name}. 6 van 6 skills. De lijn heeft een gat bij een skill die nog niet is ingeschat.`,
      en: `Shows the level for each skill. ${name}. 6 of 6 skills. The line has a gap at a skill that is not rated yet.`,
    }[language],
  );
});

it.each(['current', 'desired'] as const)(
  'has the name and the levels of a profile that is %s on the same side',
  (side) => {
    const { content } = describeProfile(workshop, side, 'en');
    for (const end of ['from', 'to'] as const) {
      const hasLevels = content.skills.some((ratings) => ratings[end] !== undefined);
      expect(content[end] !== undefined).toBe(hasLevels);
    }
  },
);

it('tells in the chart that skills are left out', () => {
  expect(describeGap(workshop, 'en', 4).content.selection).toBe('4 of 6 skills');
  expect(describeProfile(workshop, 'desired', 'nl', 3).content.selection).toBe('3 van 6 skills');
});

it('has a title without a title of the mapping, and tells apart roles with the same name', () => {
  const roles = workshop.roles.map((role) => ({ ...role, name: 'Planner' }));
  const map = { ...workshop, id: testId(500_002), title: ' ', roles };
  expect(describeGap(map, 'en').content).toMatchObject({
    title: 'Untitled mapping',
    from: 'From, current: Planner (1)',
    to: 'To, desired: Planner (2)',
  });
  expect(describeProfile(map, 'desired', 'en').content.to).toBe('Desired: Planner (1)');
});

it('tells how many skills are in the chart', () => {
  expect(describeSelection(12, 30, translations.nl)).toBe('12 van 30 skills');
  expect(describeSelection(12, 30, translations.en)).toBe('12 of 30 skills');
});
