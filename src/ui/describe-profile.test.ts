import { expect, it } from 'vitest';
import { createScale, roleA } from '../core/fixtures/scale';
import { buildProfile } from '../core/skills-profile';
import { translations } from '../i18n/index';
import { describeNoOutcomes, describeProfileRatings } from './describe-profile';

it.each<['nl' | 'en', (number | null)[], string, boolean]>([
  ['nl', [0, 3], 'Alle skills zijn ingeschat.', false],
  ['nl', [0, null], '1 skill is nog niet ingeschat.', true],
  ['nl', [null, 2, null], '2 skills zijn nog niet ingeschat.', true],
  ['nl', [null, null], 'Voor deze keuze is nog geen enkele skill ingeschat.', true],
  ['en', [0, 3], 'All skills are rated.', false],
  ['en', [0, null], '1 skill is not rated yet.', true],
  ['en', [null, 2, null], '2 skills are not rated yet.', true],
  ['en', [null, null], 'No skill is rated yet for this choice.', true],
])('tells in %s how many skills of %j are rated', (language, ranks, text, hasUnrated) => {
  const map = createScale(
    6,
    ranks.map((desired) => ({ current: null, desired })),
  );
  expect(describeProfileRatings(buildProfile(map, roleA), translations[language])).toEqual({
    text,
    hasUnrated,
  });
});

it.each<['nl' | 'en', [string, number | null][], string]>([
  ['nl', [], 'Deze skill heeft nog geen leeruitkomsten.'],
  ['nl', [['Bakes', 4]], 'Deze skill heeft geen leeruitkomsten tot en met dit niveau.'],
  ['en', [], 'This skill has no learning outcomes yet.'],
  ['en', [['Bakes', 4]], 'This skill has no learning outcomes up to and including this level.'],
  // The list without a level then shows that there are some.
  ['en', [['Bakes', null]], 'This skill has no learning outcomes up to and including this level.'],
])('explains in %s why a skill with %j shows none with a level', (language, outcomes, text) => {
  const [skill] = createScale(6, [{ current: 1, desired: 1, outcomes }]).skills;
  if (!skill) throw new Error('The scale has a skill');
  expect(describeNoOutcomes(skill, translations[language])).toBe(text);
});
