import { describe, expect, it } from 'vitest';
import { copySkillsMap } from './copy-skills-map';
import { bakery, deepFreeze, ids, testId } from './fixtures/bakery';
import { limits } from './limits';
import type { SkillsMap } from './schema';
import { listIds, parseSkillsMap, serialiseSkillsMap } from './skills-map-file';

const now = '2026-04-01T09:00:00.000Z';

function copy(map: SkillsMap, title = 'Copy'): SkillsMap {
  let last = 1000;
  return copySkillsMap(map, { title, now, createId: () => testId(++last) });
}

/** Replaces every id by its place in the document, so that two documents can be compared. */
function withPlaces(map: SkillsMap): unknown {
  let text = JSON.stringify(map);
  for (const { id, path } of listIds(map)) text = text.replaceAll(id, path.join('.'));
  return JSON.parse(text);
}

describe('copySkillsMap', () => {
  it('gives everything a new id', () => {
    const original = new Set([...listIds(bakery)].map(({ id }) => id));
    const copied = [...listIds(copy(bakery))].map(({ id }) => id);
    expect(copied).toHaveLength(original.size);
    expect(copied.filter((id) => original.has(id))).toEqual([]);
  });

  it('keeps the content, with references to the same places', () => {
    const expected = { ...bakery, title: 'Copy', createdAt: now, updatedAt: now };
    expect(withPlaces(copy(bakery))).toEqual(withPlaces(expected));
  });

  it('gives a valid document', () => {
    const map = copy(bakery);
    expect(parseSkillsMap(serialiseSkillsMap(map))).toEqual({ ok: true, map, warnings: [] });
  });

  it('keeps a learning outcome without a level', () => {
    const [skill] = bakery.skills;
    if (!skill) throw new Error('The example has skills');
    const outcomes = skill.outcomes.map((outcome) => ({ ...outcome, levelId: null }));
    const map = copy({ ...bakery, skills: [{ ...skill, outcomes }, ...bakery.skills.slice(1)] });
    expect(map.skills[0]?.outcomes.map(({ levelId }) => levelId)).toEqual([null, null]);
  });

  it('shares nothing with the original that can change', () => {
    const map = copy(bakery);
    expect(() => deepFreeze(map)).not.toThrow();
    expect(map.formatVersion).not.toBe(bakery.formatVersion);
  });

  it('shortens a title that is too long', () => {
    expect(copy(bakery, 'x'.repeat(limits.nameLength)).title).toHaveLength(limits.nameLength);
    expect(copy(bakery, 'x'.repeat(limits.nameLength + 1)).title).toHaveLength(limits.nameLength);
  });

  it('does not cut a character in half', () => {
    const start = 'x'.repeat(limits.nameLength - 1);
    expect(copy(bakery, `${start}\u{1f35e}`).title).toBe(start);
  });

  it('refuses a reference to something that does not exist', () => {
    const roles = bakery.roles.map((role) => ({
      ...role,
      ratings: { current: { [ids.unused]: ids.some }, desired: {} },
    }));
    expect(() => copy({ ...bakery, roles })).toThrow('reference');
  });
});
