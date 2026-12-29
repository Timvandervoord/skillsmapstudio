import { expect, it } from 'vitest';
import { translations } from '../i18n/index';
import { describeSkillChange } from './describe-skill-change';

it.each([
  ['nl', 'added', '“<b>Bakken</b>” is toegevoegd op plek 3 van 3.'],
  ['nl', 'moved', '“<b>Bakken</b>” staat nu op plek 3 van 3.'],
  ['en', 'added', '“<b>Bakken</b>” was added at position 3 of 3.'],
  ['en', 'moved', '“<b>Bakken</b>” is now at position 3 of 3.'],
] as const)('tells in %s where a skill is that was %s', (language, code, text) => {
  const change = { code, name: '<b>Bakken</b>', position: 2, count: 3 };
  expect(describeSkillChange(change, translations[language].skillList)).toBe(text);
});

it.each([
  ['nl', '“Bakken” is verwijderd. Aantal skills: 1.'],
  ['en', '“Bakken” was removed. Number of skills: 1.'],
] as const)('tells in %s how many skills remain', (language, text) => {
  const change = { code: 'removed', name: 'Bakken', count: 1 } as const;
  expect(describeSkillChange(change, translations[language].skillList)).toBe(text);
});
