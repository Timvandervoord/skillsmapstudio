import { describe, expect, it } from 'vitest';
import { bakery, deepFreeze, ids, open, testId } from './fixtures/bakery';
import type { LearningOutcome, OutcomeRow, Skill, SkillsMap } from './schema';
import {
  addOutcome,
  addRow,
  addSkill,
  countFilledRows,
  countSkillContent,
  isLowestLevel,
  listOutcomeLevels,
  moveSkill,
  removeOutcome,
  removeRow,
  removeSkill,
  updateOutcome,
  updateRow,
  updateSkill,
} from './skill-operations';

function getSkill(map: SkillsMap, skillId: string): Skill {
  const skill = map.skills.find(({ id }) => id === skillId);
  if (!skill) throw new Error('No such skill');
  return skill;
}

function getOutcome(map: SkillsMap, outcomeId: string): LearningOutcome {
  const outcome = map.skills.flatMap(({ outcomes }) => outcomes).find(({ id }) => id === outcomeId);
  if (!outcome) throw new Error('No such outcome');
  return outcome;
}

const baking = getSkill(bakery, ids.baking);
const selling = getSkill(bakery, ids.selling);
const cleaning = getSkill(bakery, ids.cleaning);
const bread = getOutcome(bakery, ids.bread);
const cake = getOutcome(bakery, ids.cake);

const tooLong = (field: string) => ({ ok: false, error: { code: 'text-too-long', field } });
const tooMany = { ok: false, error: { code: 'too-many' } };

describe('skills', () => {
  it('are added at the end', () => {
    expect(open(addSkill(bakery, { id: ids.unused, name: 'Planning' }))).toEqual({
      ...bakery,
      skills: [
        ...bakery.skills,
        { id: ids.unused, name: 'Planning', description: '', outcomes: [] },
      ],
    });
    const described = open(addSkill(bakery, { id: ids.unused, name: 'P', description: 'Ahead' }));
    expect(described.skills.at(-1)?.description).toBe('Ahead');
  });

  it('need a name', () => {
    const blank = { ok: false, error: { code: 'blank-name', field: 'name' } };
    expect(addSkill(bakery, { id: ids.unused, name: ' \n' })).toEqual(blank);
    expect(updateSkill(bakery, ids.baking, { name: '' })).toEqual(blank);
    expect(updateSkill(bakery, ids.baking, { name: '\u200b' })).toEqual(blank);
  });

  it('have limits', () => {
    expect(addSkill(bakery, { id: ids.unused, name: 'x'.repeat(201) })).toEqual(tooLong('name'));
    expect(updateSkill(bakery, ids.baking, { description: 'x'.repeat(5001) })).toEqual(
      tooLong('description'),
    );
    let map = bakery;
    for (let number = 1000; map.skills.length < 200; number++) {
      map = open(addSkill(map, { id: testId(number), name: 'Skill' }));
    }
    expect(addSkill(map, { id: ids.unused, name: 'One more' })).toEqual(tooMany);
  });

  it('change only in the given fields', () => {
    expect(open(updateSkill(bakery, ids.baking, { name: 'Pastry' })).skills).toEqual([
      { ...baking, name: 'Pastry' },
      selling,
      cleaning,
    ]);
    const all = { name: 'Pastry', description: 'Sweet' };
    expect(open(updateSkill(bakery, ids.baking, all)).skills[0]).toEqual({ ...baking, ...all });
  });

  it('keep their id and learning outcomes when a whole skill is given as changes', () => {
    expect(open(updateSkill(bakery, ids.baking, cleaning)).skills[0]).toEqual({
      ...baking,
      name: 'Cleaning',
      description: '',
    });
  });

  it.each([
    [0, [cleaning, baking, selling]],
    [1, [baking, cleaning, selling]],
    [2, [baking, selling, cleaning]],
  ])('move to position %i', (position, skills) => {
    expect(open(moveSkill(bakery, ids.cleaning, position))).toEqual({ ...bakery, skills });
  });

  it('move from the first to the last position', () => {
    expect(open(moveSkill(bakery, ids.baking, 2)).skills).toEqual([selling, cleaning, baking]);
  });

  it.each([-1, 3, 0.5, NaN])('cannot move to position %d', (position) => {
    expect(() => moveSkill(bakery, ids.baking, position)).toThrow(RangeError);
  });

  it('count what goes with them, also a rating on the lowest level', () => {
    expect(countSkillContent(bakery, ids.baking)).toEqual({
      outcomes: 2,
      ratings: 2,
      hasDescription: true,
    });
    expect(countSkillContent(bakery, ids.selling)).toEqual({
      outcomes: 1,
      ratings: 3,
      hasDescription: false,
    });
    expect(countSkillContent(bakery, ids.cleaning)).toEqual({
      outcomes: 0,
      ratings: 0,
      hasDescription: false,
    });
  });

  it('do not count a description without anything to see', () => {
    const map = open(updateSkill(bakery, ids.cleaning, { description: ' \u200b\n' }));
    expect(countSkillContent(map, ids.cleaning).hasDescription).toBe(false);
  });

  it('take their learning outcomes and all their ratings with them', () => {
    const map = open(removeSkill(bakery, ids.selling));
    expect(map.skills).toEqual([baking, cleaning]);
    expect(map.roles.map(({ ratings }) => ratings)).toEqual([
      { current: { [ids.baking]: ids.some }, desired: { [ids.baking]: ids.all } },
      { current: {}, desired: {} },
    ]);
  });
});

describe('learning outcomes', () => {
  it('are added at the end of a skill, without a level by default', () => {
    const map = open(addOutcome(bakery, ids.selling, { id: ids.unused }));
    expect(map.skills).toEqual([
      baking,
      {
        ...selling,
        outcomes: [...selling.outcomes, { id: ids.unused, title: '', levelId: null, rows: [] }],
      },
      cleaning,
    ]);
    const full = { id: ids.unused, title: 'Calculates', levelId: ids.all };
    expect(getOutcome(open(addOutcome(bakery, ids.selling, full)), ids.unused)).toEqual({
      ...full,
      rows: [],
    });
  });

  it('change only in the given fields', () => {
    const change = (changes: Partial<LearningOutcome>) =>
      getOutcome(open(updateOutcome(bakery, ids.bread, changes)), ids.bread);
    expect(change({ title: '' })).toEqual({ ...bread, title: '' });
    expect(change({ levelId: ids.all })).toEqual({ ...bread, levelId: ids.all });
    expect(change({ levelId: null })).toEqual({ ...bread, levelId: null });
    expect(change({ id: ids.unused, rows: [], title: 'New' })).toEqual({ ...bread, title: 'New' });
  });

  it('leave the rest of the mapping alone', () => {
    const map = open(updateOutcome(bakery, ids.bread, { title: 'New' }));
    expect(map).toEqual({
      ...bakery,
      skills: [{ ...baking, outcomes: [{ ...bread, title: 'New' }, cake] }, selling, cleaning],
    });
  });

  it('cannot get the lowest level', () => {
    const refused = { ok: false, error: { code: 'lowest-level', field: 'levelId' } };
    expect(addOutcome(bakery, ids.baking, { id: ids.unused, levelId: ids.none })).toEqual(refused);
    expect(updateOutcome(bakery, ids.bread, { levelId: ids.none })).toEqual(refused);
  });

  it.each([2, 3, 11])('can choose every level except the lowest of %i', (count) => {
    const levels = Array.from({ length: count }, (_, rank) => ({
      id: testId(1000 + rank),
      name: `Level ${rank}`,
      taskDescription: '',
      personDescription: '',
    }));
    const map = { ...bakery, levels, skills: [], roles: [] };
    expect(listOutcomeLevels(map)).toEqual(levels.slice(1));
  });

  it('are on the lowest level only when that is their level', () => {
    expect(isLowestLevel(bakery, ids.none)).toBe(true);
    expect(isLowestLevel(bakery, ids.some)).toBe(false);
    expect(isLowestLevel(bakery, null)).toBe(false);
    expect(isLowestLevel({ ...bakery, levels: bakery.levels.slice(1) }, ids.some)).toBe(true);
  });

  it('can get the level just above the lowest', () => {
    const added = open(addOutcome(bakery, ids.selling, { id: ids.unused, levelId: ids.some }));
    expect(getOutcome(added, ids.unused).levelId).toBe(ids.some);
    const updated = open(updateOutcome(bakery, ids.cake, { levelId: ids.some }));
    expect(getOutcome(updated, ids.cake).levelId).toBe(ids.some);
  });

  it('can still change when they already have the lowest level', () => {
    const map = deepFreeze({ ...bakery, levels: bakery.levels.slice(1) });
    const changes = { title: 'New', levelId: ids.some };
    expect(getOutcome(open(updateOutcome(map, ids.bread, changes)), ids.bread)).toEqual({
      ...bread,
      ...changes,
    });
    expect(open(updateOutcome(map, ids.bread, { title: 'New' }))).toBeDefined();
  });

  it('have limits', () => {
    const title = 'x'.repeat(201);
    expect(addOutcome(bakery, ids.baking, { id: ids.unused, title })).toEqual(tooLong('title'));
    expect(updateOutcome(bakery, ids.bread, { title })).toEqual(tooLong('title'));
    let map = bakery;
    for (let number = 1000; getSkill(map, ids.baking).outcomes.length < 50; number++) {
      map = open(addOutcome(map, ids.baking, { id: testId(number) }));
    }
    expect(addOutcome(map, ids.baking, { id: ids.unused })).toEqual(tooMany);
    expect(addOutcome(map, ids.selling, { id: ids.unused }).ok).toBe(true);
  });

  it('can be removed', () => {
    expect(open(removeOutcome(bakery, ids.bread))).toEqual({
      ...bakery,
      skills: [{ ...baking, outcomes: [cake] }, selling, cleaning],
    });
  });
});

describe('rows', () => {
  const [flour, dough] = bread.rows;
  const texts = {
    verb: 'haalt',
    object: 'bestellingen',
    preposition: 'bij',
    context: 'leveranciers',
    verbParticle: 'op',
    requirement: 'elke week',
  };

  it('are added at the end of a learning outcome', () => {
    const map = open(addRow(bakery, ids.bread, { id: ids.unused, type: 'skill', ...texts }));
    expect(map).toEqual({
      ...bakery,
      skills: [
        {
          ...baking,
          outcomes: [
            { ...bread, rows: [flour, dough, { id: ids.unused, type: 'skill', ...texts }] },
            cake,
          ],
        },
        selling,
        cleaning,
      ],
    });
  });

  it('start with empty texts', () => {
    const map = open(addRow(bakery, ids.cake, { id: ids.unused, type: 'responsibility' }));
    expect(getOutcome(map, ids.cake).rows).toEqual([
      {
        id: ids.unused,
        type: 'responsibility',
        verb: '',
        object: '',
        preposition: '',
        context: '',
        verbParticle: '',
        requirement: '',
      },
    ]);
  });

  it('change only in the given fields', () => {
    const change = (changes: Partial<OutcomeRow>) =>
      getOutcome(open(updateRow(bakery, ids.flourRow, changes)), ids.bread).rows;
    expect(change({ verb: 'Knows' })).toEqual([{ ...flour, verb: 'Knows' }, dough]);
    expect(change({ type: 'skill', ...texts })).toEqual([
      { id: ids.flourRow, type: 'skill', ...texts },
      dough,
    ]);
    expect(change({ id: ids.unused })).toEqual([flour, dough]);
  });

  it('have limits', () => {
    const context = 'x'.repeat(5001);
    expect(addRow(bakery, ids.cake, { id: ids.unused, type: 'skill', context })).toEqual(
      tooLong('context'),
    );
    expect(updateRow(bakery, ids.flourRow, { context })).toEqual(tooLong('context'));
    let map = bakery;
    for (let number = 1000; getOutcome(map, ids.bread).rows.length < 50; number++) {
      map = open(addRow(map, ids.bread, { id: testId(number), type: 'skill' }));
    }
    expect(addRow(map, ids.bread, { id: ids.unused, type: 'skill' })).toEqual(tooMany);
  });

  it.each(['verb', 'object', 'preposition', 'context', 'verbParticle', 'requirement'] as const)(
    'count when there is something to see in %s',
    (field) => {
      const empty = open(addRow(bakery, ids.cake, { id: ids.unused, type: 'skill' }));
      expect(countFilledRows(empty, ids.cake)).toBe(0);
      const count = (text: string) =>
        countFilledRows(open(updateRow(empty, ids.unused, { [field]: text })), ids.cake);
      expect(count(' \u200b')).toBe(0);
      expect(count('x')).toBe(1);
    },
  );

  it('count per learning outcome', () => {
    expect(countFilledRows(bakery, ids.bread)).toBe(2);
    expect(countFilledRows(bakery, ids.cake)).toBe(0);
  });

  it('can be removed', () => {
    expect(open(removeRow(bakery, ids.flourRow))).toEqual({
      ...bakery,
      skills: [{ ...baking, outcomes: [{ ...bread, rows: [dough] }, cake] }, selling, cleaning],
    });
  });
});

it('shares what does not change', () => {
  const map = open(updateRow(bakery, ids.flourRow, { verb: 'Knows' }));
  expect(map.skills[1]).toBe(selling);
  expect(map.roles).toBe(bakery.roles);
});

describe('programming errors', () => {
  it.each<[string, (id: string) => unknown]>([
    ['updateSkill', (id) => updateSkill(bakery, id, {})],
    ['moveSkill', (id) => moveSkill(bakery, id, 0)],
    ['removeSkill', (id) => removeSkill(bakery, id)],
    ['countSkillContent', (id) => countSkillContent(bakery, id)],
    ['countFilledRows', (id) => countFilledRows(bakery, id)],
    ['addOutcome', (id) => addOutcome(bakery, id, { id: ids.unused })],
    ['updateOutcome', (id) => updateOutcome(bakery, id, {})],
    ['removeOutcome', (id) => removeOutcome(bakery, id)],
    ['addRow', (id) => addRow(bakery, id, { id: ids.unused, type: 'skill' })],
    ['updateRow', (id) => updateRow(bakery, id, {})],
    ['removeRow', (id) => removeRow(bakery, id)],
    [
      'the level of addOutcome',
      (levelId) => addOutcome(bakery, ids.baking, { id: ids.unused, levelId }),
    ],
    ['the level of updateOutcome', (levelId) => updateOutcome(bakery, ids.bread, { levelId })],
  ])('%s throws for an id that does not exist', (_, run) => {
    // The second exists, but is a role.
    for (const id of [ids.unused, ids.baker]) {
      expect(() => run(id)).toThrow('The mapping does not have this');
    }
    // Not an id at all; the message must not repeat it.
    expect(() => run('__proto__')).toThrow(/^(?!.*__proto__)/);
  });

  it.each<[string, (id: string) => unknown]>([
    ['addSkill', (id) => addSkill(bakery, { id, name: 'New' })],
    ['addOutcome', (id) => addOutcome(bakery, ids.baking, { id })],
    ['addRow', (id) => addRow(bakery, ids.bread, { id, type: 'skill' })],
  ])('%s throws for a new id that is taken or not a UUID', (_, run) => {
    for (const id of [ids.none, ids.doughRow, bakery.id]) expect(() => run(id)).toThrow('taken');
    for (const id of ['', '__proto__']) expect(() => run(id)).toThrow('UUID');
  });

  it('throws for a type of row that does not exist, without repeating it', () => {
    const changes: object = { type: 'attitude' };
    expect(() => updateRow(bakery, ids.flourRow, changes)).toThrow(/^Invalid value for type$/);
  });
});
