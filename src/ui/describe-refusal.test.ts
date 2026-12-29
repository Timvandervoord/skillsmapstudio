import { describe, expect, it } from 'vitest';
import { bakery, ids, testId } from '../core/fixtures/bakery';
import { createScale } from '../core/fixtures/scale';
import { languages } from '../core/language';
import { addLevel, updateLevel } from '../core/level-operations';
import { limits } from '../core/limits';
import type { OperationResult } from '../core/operation';
import { addRole, updateRole } from '../core/role-operations';
import {
  addOutcome,
  addRow,
  addSkill,
  updateOutcome,
  updateRow,
  updateSkill,
} from '../core/skill-operations';
import { translations } from '../i18n/index';
import { describeRefusal, describeRefusedText, type RefusedItem } from './describe-refusal';

function refuse(result: OperationResult) {
  if (result.ok) throw new Error('Expected a refusal');
  return result.error;
}

describe.each(languages)('in %s', (language) => {
  const texts = translations[language];
  const describeIt = (error: Parameters<typeof describeRefusal>[0], item: RefusedItem = 'skill') =>
    describeRefusal(error, item, texts);

  const long = 'x'.repeat(limits.textLength + 1);
  it.each<[string, RefusedItem, number, OperationResult]>([
    ['name', 'skill', limits.nameLength, updateSkill(bakery, ids.baking, { name: long })],
    ['name', 'level', limits.nameLength, updateLevel(bakery, ids.some, { name: long })],
    ...(['taskDescription', 'personDescription'] as const).map<
      [string, RefusedItem, number, OperationResult]
    >((field) => [
      field,
      'level',
      limits.textLength,
      updateLevel(bakery, ids.some, { [field]: long }),
    ]),
    ['name', 'role', limits.nameLength, updateRole(bakery, ids.baker, { name: long })],
    [
      'description',
      'role',
      limits.textLength,
      updateRole(bakery, ids.baker, { description: long }),
    ],
    ['title', 'outcome', limits.nameLength, updateOutcome(bakery, ids.bread, { title: long })],
    [
      'description',
      'skill',
      limits.textLength,
      updateSkill(bakery, ids.baking, { description: long }),
    ],
    ...(['verb', 'object', 'preposition', 'context', 'verbParticle', 'requirement'] as const).map<
      [string, RefusedItem, number, OperationResult]
    >((field) => [
      field,
      'row',
      limits.textLength,
      updateRow(bakery, ids.flourRow, { [field]: long }),
    ]),
  ])('names the maximum that applies to the %s of a %s', (_, item, maximum, result) => {
    const numbers = describeIt(refuse(result), item).match(/\d+/g);
    expect(numbers).toEqual([String(maximum)]);
  });

  it('names what there are too many of, with the maximum', () => {
    const fill = <Item extends { id: string }>(item: Item, count: number): Item[] =>
      Array.from({ length: count }, (_, index) => ({ ...item, id: testId(1000 + index) }));
    const [skill] = bakery.skills;
    const [outcome] = skill?.outcomes ?? [];
    const [row] = outcome?.rows ?? [];
    if (!skill || !outcome || !row) throw new Error('Expected a row');
    const withOutcome = (changes: object) => ({
      ...bakery,
      skills: [{ ...skill, outcomes: [{ ...outcome, ...changes }] }],
    });
    const { items } = texts.places;

    const skills = { ...bakery, skills: fill({ ...skill, outcomes: [] }, limits.skills) };
    const refusedSkill = refuse(addSkill(skills, { id: ids.unused, name: 'New' }));
    expect(describeIt(refusedSkill, 'skill')).toContain(`${limits.skills} ${items.skills}s`);

    const outcomes = {
      ...bakery,
      skills: [{ ...skill, outcomes: fill({ ...outcome, rows: [] }, limits.outcomesPerSkill) }],
    };
    const refusedOutcome = refuse(addOutcome(outcomes, skill.id, { id: ids.unused }));
    expect(describeIt(refusedOutcome, 'outcome')).toContain(
      `${limits.outcomesPerSkill} ${items.outcomes}`,
    );

    const rows = withOutcome({ rows: fill(row, limits.rowsPerOutcome) });
    const refusedRow = refuse(addRow(rows, outcome.id, { id: ids.unused, type: 'skill' }));
    expect(describeIt(refusedRow, 'row')).toContain(`${limits.rowsPerOutcome} ${items.rows}`);

    const levels = createScale(limits.levels, []);
    const refusedLevel = refuse(addLevel(levels, { id: ids.unused, name: 'New' }, 0));
    expect(describeIt(refusedLevel, 'level')).toContain(`${limits.levels} ${items.levels}`);

    const [role] = bakery.roles;
    if (!role) throw new Error('Expected a role');
    const roles = { ...bakery, roles: fill(role, limits.roles) };
    const refusedRole = refuse(addRole(roles, { id: ids.unused, name: 'New' }));
    expect(describeIt(refusedRole, 'role')).toContain(`${limits.roles} ${items.roles}`);
  });

  it('has its own words for every other reason', () => {
    const blank = refuse(updateSkill(bakery, ids.baking, { name: '\u200b' }));
    const lowest = refuse(updateOutcome(bakery, ids.bread, { levelId: ids.none }));
    expect(describeIt(blank)).toBe(texts.refusals.blankName);
    expect(describeIt(lowest, 'outcome')).toBe(texts.refusals.lowestLevel);
    expect(describeIt({ code: 'too-few' })).toBe(texts.refusals.tooFewLevels);
    expect(describeIt({ code: 'level-in-use' })).toBe(texts.refusals.levelInUse);
    expect(describeIt({ code: 'document-too-large' })).toBe(texts.mapping.refused.size);
    expect(describeIt({ code: 'busy' })).toBe(texts.refusals.busy);
  });

  it.each<[string, OperationResult, 'oldNameReturns' | 'nameReturns' | 'textReturns']>([
    ['an empty name', updateSkill(bakery, ids.baking, { name: '' }), 'oldNameReturns'],
    ['a long name', updateSkill(bakery, ids.baking, { name: long }), 'nameReturns'],
    ['a long text', updateRow(bakery, ids.flourRow, { verb: long }), 'textReturns'],
  ])('tells what comes back after leaving a field with %s', (_, result, returns) => {
    const error = refuse(result);
    const explanation = describeRefusedText({ field: 'field', text: '', error }, 'row', texts);
    expect(explanation).toBe(`${describeIt(error, 'row')} ${texts.refusals[returns]}`);
  });
});
