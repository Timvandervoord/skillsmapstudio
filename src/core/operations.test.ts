import { expect, it } from 'vitest';
import { bakery, deepFreeze, testId } from './fixtures/bakery';
import * as levelOperations from './level-operations';
import { updateMapping } from './mapping-operations';
import type { OperationResult } from './operation';
import * as roleOperations from './role-operations';
import type { SkillsMap } from './schema';
import * as skillOperations from './skill-operations';
import { parseSkillsMap, serialiseSkillsMap } from './skills-map-file';

/** Gives the same series of numbers from 0 to 1 for the same seed (mulberry32). */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

function createActions(random: () => number) {
  let lastId = 1000;
  const newId = () => testId(++lastId);
  const below = (count: number) => Math.floor(random() * count);
  const pick = <T>(items: readonly T[]): T => {
    const item = items[below(items.length)];
    if (item === undefined) throw new Error('Nothing to pick from');
    return item;
  };
  const text = () =>
    pick([
      '',
      ' ',
      'Plain',
      ' "quotes" \\ \r\n <b> ',
      '\ud800 \u2028',
      '🥐'.repeat(100),
      '🥐'.repeat(101),
      '__proto__',
      pick(['x'.repeat(5000), 'x'.repeat(5001), 'Rare']),
    ]);
  const texts = (...fields: string[]) =>
    Object.fromEntries(fields.filter(() => random() < 0.5).map((field) => [field, text()]));
  const rowTexts = () =>
    texts('verb', 'object', 'preposition', 'context', 'verbParticle', 'requirement');
  const type = () => pick(['responsibility', 'skill', 'knowledge'] as const);
  const levelOrNone = (map: SkillsMap) => pick([null, ...map.levels.map(({ id }) => id)]);
  const place = (map: SkillsMap) => ({
    roleId: pick(map.roles).id,
    skillId: pick(map.skills).id,
    side: pick(['current', 'desired'] as const),
  });
  const outcomes = (map: SkillsMap) => map.skills.flatMap((skill) => skill.outcomes);
  const rows = (map: SkillsMap) => outcomes(map).flatMap((outcome) => outcome.rows);

  const actions: Record<
    Exclude<
      keyof typeof levelOperations | keyof typeof roleOperations | keyof typeof skillOperations,
      // These only look at a mapping.
      | 'countLevelUse'
      | 'countRankChanges'
      | 'countNewOnLowestLevel'
      | 'countRoleContent'
      | 'countSkillContent'
      | 'countFilledRows'
      | 'isLowestLevel'
      | 'listOutcomeLevels'
    >,
    (map: SkillsMap) => OperationResult
  > & { updateMapping: (map: SkillsMap) => OperationResult } = {
    updateMapping: (map) => updateMapping(map, texts('title', 'description')),
    addSkill: (map) =>
      skillOperations.addSkill(map, { id: newId(), name: text(), ...texts('description') }),
    updateSkill: (map) =>
      skillOperations.updateSkill(map, pick(map.skills).id, texts('name', 'description')),
    moveSkill: (map) =>
      skillOperations.moveSkill(map, pick(map.skills).id, below(map.skills.length)),
    removeSkill: (map) => skillOperations.removeSkill(map, pick(map.skills).id),
    addOutcome: (map) =>
      skillOperations.addOutcome(map, pick(map.skills).id, {
        id: newId(),
        levelId: levelOrNone(map),
        ...texts('title'),
      }),
    updateOutcome: (map) =>
      skillOperations.updateOutcome(map, pick(outcomes(map)).id, {
        levelId: levelOrNone(map),
        ...texts('title'),
      }),
    removeOutcome: (map) => skillOperations.removeOutcome(map, pick(outcomes(map)).id),
    addRow: (map) =>
      skillOperations.addRow(map, pick(outcomes(map)).id, {
        id: newId(),
        type: type(),
        ...rowTexts(),
      }),
    updateRow: (map) =>
      skillOperations.updateRow(map, pick(rows(map)).id, { type: type(), ...rowTexts() }),
    removeRow: (map) => skillOperations.removeRow(map, pick(rows(map)).id),
    addRole: (map) =>
      roleOperations.addRole(map, { id: newId(), name: text(), ...texts('description') }),
    updateRole: (map) =>
      roleOperations.updateRole(map, pick(map.roles).id, texts('name', 'description')),
    removeRole: (map) => roleOperations.removeRole(map, pick(map.roles).id),
    setRating: (map) => roleOperations.setRating(map, place(map), pick(map.levels).id),
    clearRating: (map) => roleOperations.clearRating(map, place(map)),
    addLevel: (map) =>
      levelOperations.addLevel(
        map,
        { id: newId(), name: text(), ...texts('taskDescription', 'personDescription') },
        below(map.levels.length + 1),
      ),
    updateLevel: (map) =>
      levelOperations.updateLevel(
        map,
        pick(map.levels).id,
        texts('name', 'taskDescription', 'personDescription'),
      ),
    moveLevel: (map) =>
      levelOperations.moveLevel(map, pick(map.levels).id, below(map.levels.length)),
    removeLevel: (map) => {
      const { id } = pick(map.levels);
      const others = map.levels.filter((level) => level.id !== id);
      return levelOperations.removeLevel(map, id, ...(random() < 0.5 ? [pick(others).id] : []));
    },
  };

  return {
    /** Runs a random action for which the mapping has what it needs. */
    run(map: SkillsMap): { name: string; result: OperationResult } {
      const possible = Object.entries(actions).filter(([name]) => {
        if (/^(add(Skill|Role|Level)|updateMapping)$|Level$/.test(name)) return true;
        if (/Row$/.test(name) && name !== 'addRow') return rows(map).length > 0;
        if (/Outcome$|Row$/.test(name) && name !== 'addOutcome') return outcomes(map).length > 0;
        if (/Rating$/.test(name)) return map.roles.length > 0 && map.skills.length > 0;
        return (/Role$/.test(name) ? map.roles : map.skills).length > 0;
      });
      // Adding twice as often makes the mapping grow, so that it also reaches limits.
      const adding = possible.filter(([name]) => name.startsWith('add'));
      const [name, action] = pick([...possible, ...adding]);
      return { name, result: action(map) };
    },
    count: Object.keys(actions).length,
  };
}

it('only makes documents that open again unchanged', { timeout: 60_000 }, () => {
  const succeeded = new Set<string>();
  const codes = new Set<string>();
  let expectedSuccesses = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const actions = createActions(createRandom(seed));
    expectedSuccesses = actions.count;
    let map = bakery;
    for (let step = 1; step <= 400; step++) {
      const before = map;
      const { name, result } = actions.run(before);
      const label = `seed ${seed}, step ${step}, ${name}`;
      if (!result.ok) {
        codes.add(result.error.code);
        continue;
      }
      succeeded.add(name);
      map = deepFreeze(result.map);
      const text = serialiseSkillsMap(map);
      const opened = parseSkillsMap(text);
      expect(opened, label).toEqual({ ok: true, map, warnings: [] });
      // Also the order of the fields, so that saving does not depend on how a document was made.
      expect(opened.ok && serialiseSkillsMap(opened.map) === text, label).toBe(true);
      expect(map.updatedAt, label).toBe(bakery.updatedAt);
    }
  }
  expect(succeeded.size).toBe(expectedSuccesses);
  expect([...codes].sort()).toEqual([
    'blank-name',
    'level-in-use',
    'lowest-level',
    'text-too-long',
    'too-few',
    'too-many',
  ]);
});
