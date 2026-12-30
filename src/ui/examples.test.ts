import { describe, expect, it } from 'vitest';
import { formatRow } from '../core/format-row';
import { analyseGap } from '../core/gap-analysis';
import { languages } from '../core/language';
import type { SkillsMap } from '../core/schema';
import { parseSkillsMap, serialiseSkillsMap } from '../core/skills-map-file';
import { hasVisibleText } from '../core/visible-text';
import { translations } from '../i18n/index';
import { createDocumentTexts } from './document-texts';

const _ = null;

/** Copied by hand from the source: a line per role, a number per skill. */
const desiredRanks = [
  [3, 2, 2, 2, 2, 2, 2, 3, 3, 2, 2, 2, 2],
  [2, 3, 2, 2, 4, 3, 3, 4, 2, 4, 2, 1, 3],
  [3, 3, 4, 2, 1, 1, 2, 4, 1, 3, 4, 4, 3],
  [4, 4, 3, 3, 1, 1, 1, 4, 1, 2, 3, 3, 2],
  [1, 2, 1, 1, 3, 4, 2, 2, 4, 4, 2, 1, 3],
  [4, 3, 3, 4, 1, 1, 2, 2, 1, 2, 2, 4, 4],
  [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 2, 1, 2],
];

const unrated = Array.from({ length: 13 }, () => _);
const currentRanks = [
  [2, 1, 1, 0, 2, 1, 0, 2, 4, 2, 1, 3, 1],
  unrated,
  unrated,
  unrated,
  [1, 1, 0, 1, 2, 3, _, 1, 4, 3, 2, 0, 2],
  unrated,
  unrated,
];

/** A line per skill, a number per learning outcome. */
const outcomeRanks = [
  [2, 1, 2, 3],
  [2, 3, 3, 4],
  [3, 2, 2, 4],
  [3, 2, 4],
  [2, 3, _],
  [3, 4, 2],
  [1, 2, 3, _],
  [2, 4, 3],
  [2, 3, 4],
  [2, 4, 3],
  [2, 3],
  [2],
  [2, _],
];

function readExample(language: (typeof languages)[number]): { text: string; map: SkillsMap } {
  const text = createDocumentTexts(language).example;
  const result = parseSkillsMap(text);
  if (!result.ok) throw new Error(`${result.error.code} at ${result.error.path.join('.')}`);
  expect(result.warnings).toEqual([]);
  return { text, map: result.map };
}

function findRank(map: SkillsMap, levelId: string | null | undefined): number | null {
  if (levelId === null || levelId === undefined) return null;
  return map.levels.findIndex(({ id }) => id === levelId);
}

function listRanks(map: SkillsMap, side: 'current' | 'desired'): (number | null)[][] {
  return map.roles.map(({ ratings }) =>
    map.skills.map(({ id }) => findRank(map, ratings[side][id])),
  );
}

/** Everything except the texts. */
function getStructure(map: SkillsMap) {
  return {
    levels: map.levels.length,
    skills: map.skills.map(({ outcomes }) =>
      outcomes.map(({ levelId, rows }) => ({
        rank: findRank(map, levelId),
        types: rows.map(({ type }) => type),
      })),
    ),
    current: listRanks(map, 'current'),
    desired: listRanks(map, 'desired'),
  };
}

describe.each(languages)('the example in %s', (language) => {
  const { text, map } = readExample(language);

  it('is a file as the app writes it', () => {
    expect(text).toBe(`${serialiseSkillsMap(map)}\n`);
  });

  it('has the standard levels', () => {
    const levels = map.levels.map(({ name, taskDescription, personDescription }) => ({
      name,
      taskDescription,
      personDescription,
    }));
    expect(levels).toEqual(
      translations[language].standardLevels.map((level) => ({
        taskDescription: '',
        personDescription: '',
        ...level,
      })),
    );
  });

  it('has all skills, roles and learning outcomes', () => {
    const outcomes = map.skills.flatMap((skill) => skill.outcomes);
    expect([map.skills.length, map.roles.length, outcomes.length]).toEqual([13, 7, 39]);
    expect(outcomes.filter(({ levelId }) => levelId === null)).toHaveLength(3);
  });

  it('describes every skill, without loose spaces', () => {
    for (const { description } of map.skills) {
      expect(hasVisibleText(description)).toBe(true);
      expect(description).toBe(description.trim());
    }
  });

  it('has the levels that were agreed on', () => {
    expect(listRanks(map, 'desired')).toEqual(desiredRanks);
    expect(listRanks(map, 'current')).toEqual(currentRanks);
    expect(
      map.skills.map(({ outcomes }) => outcomes.map(({ levelId }) => findRank(map, levelId))),
    ).toEqual(outcomeRanks);
  });

  it.each([
    [0, 11, 0],
    [4, 8, 1],
  ])('gives role %i a total gap of %i, with %i unrated', (position, totalGap, unratedCount) => {
    const roleId = map.roles[position]?.id ?? '';
    const result = analyseGap(map, { roleId, side: 'current' }, { roleId, side: 'desired' });
    expect(result).toMatchObject({ ok: true, analysis: { totalGap, unratedCount } });
  });

  it('has a title and complete rows everywhere, without loose spaces', () => {
    for (const { title, rows } of map.skills.flatMap(({ outcomes }) => outcomes)) {
      expect(title).toMatch(/^\p{Lu}/u);
      expect(rows.map(formatRow)).not.toContain('');
      for (const row of rows) {
        expect(row.verb === '').toBe(row.type === 'knowledge');
        for (const part of Object.values(row)) expect(part).toBe(part.trim());
      }
    }
    expect(text).not.toMatch(/\S {2,}\S/);
  });
});

it('has the same structure in every language', () => {
  const [first, ...others] = languages.map((language) => getStructure(readExample(language).map));
  for (const other of others) expect(other).toEqual(first);
});
