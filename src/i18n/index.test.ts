import { expect, it } from 'vitest';
import { languages } from '../core/language';
import { createId, createSkillsMap } from '../core/skills-map';
import { parseSkillsMap, serialiseSkillsMap } from '../core/skills-map-file';
import type { Texts } from './en';
import { translations } from './index';

function listTexts(value: unknown): unknown[] {
  return typeof value === 'object' && value !== null
    ? Object.values(value).flatMap(listTexts)
    : [value];
}

it.each(languages)('has no empty texts in %s', (language) => {
  const texts = listTexts(translations[language]);
  expect(texts.length).toBeGreaterThan(0);
  expect(texts.filter((text) => typeof text !== 'string' || text.trim() === '')).toEqual([]);
});

it('has the standard levels of the design in Dutch', () => {
  // Literally the table in docs/ontwerp.md, chapter 4.
  expect(translations.nl.standardLevels).toEqual([
    { name: 'Geen' },
    {
      name: 'Basiskennis',
      taskDescription: 'Eenvoud, routine, herhaling',
      personDescription: 'Gesprekspartner, geïnteresseerde, leerling',
    },
    {
      name: 'Basisvaardig',
      taskDescription: 'Routine, juiste standaarden en werkwijzen toepassen',
      personDescription: 'Beginnend professional, vakman, werkt onder begeleiding',
    },
    {
      name: 'Competent',
      taskDescription: 'Minder routine, ervaring vereist, probleemanalyse en oplossing',
      personDescription: 'Ervaren professional, vakman, werkt zelfstandig, vakbekwaam',
    },
    {
      name: 'Ervaren',
      taskDescription:
        'Complex, niet standaard, vereist inzicht, ervaring en afwegingsvaardigheden',
      personDescription: 'Koploper, beoordelaar, meesterschap, servicespecialist',
    },
    {
      name: 'Expert',
      taskDescription:
        'Integratie van kennis en vaardigheden uit meerdere domeinen, innovatief, nieuwe oplossingen',
      personDescription: 'Expert, vernieuwer, instructeur',
    },
  ]);
});

it.each(languages)('has the same fields in every standard level in %s as in Dutch', (language) => {
  const listFields = (levels: Texts['standardLevels']) =>
    levels.map((level) => Object.keys(level).sort());
  expect(listFields(translations[language].standardLevels)).toEqual(
    listFields(translations.nl.standardLevels),
  );
});

it.each(languages)('has a different name for every standard level in %s', (language) => {
  const names = translations[language].standardLevels.map(({ name }) => name);
  expect(new Set(names).size).toBe(names.length);
});

it.each(languages)('has standard levels in %s that fit in a mapping', (language) => {
  const map = createSkillsMap({
    id: createId(),
    now: '2026-03-01T09:00:00.000Z',
    levels: translations[language].standardLevels.map((level) => ({ ...level, id: createId() })),
  });
  expect(parseSkillsMap(serialiseSkillsMap(map))).toEqual({ ok: true, map, warnings: [] });
});

it('makes a missing text a type error, which `npm run typecheck` guards', () => {
  // @ts-expect-error: every text except the label is missing
  const incomplete: Texts['menu'] = { label: 'Menu' };
  expect(incomplete).toBeDefined();
});
