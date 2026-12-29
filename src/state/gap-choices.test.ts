import { beforeEach, describe, expect, it } from 'vitest';
import { ids, testId } from '../core/fixtures/bakery';
import { createScale, skillId } from '../core/fixtures/scale';
import { workshop, workshopIds } from '../core/fixtures/workshop';
import { addRole, clearRating, setRating, removeRole } from '../core/role-operations';
import type { Id, SkillsMap } from '../core/schema';
import { addSkill, removeSkill } from '../core/skill-operations';
import { createFakePlatform, testTexts } from './fixtures/fake-platform';
import type { GapChoices } from './gap-choices.svelte';
import { Session } from './session.svelte';

const { planner, supervisor } = workshopIds;

let session: Session;
let choices: GapChoices;

// With a session, because that connects the choices to the document.
beforeEach(() => {
  session = new Session(createFakePlatform(), () => testTexts);
  session.document.replace(workshop, 'saved');
  choices = session.gapChoices;
});

function look() {
  const { sides } = choices;
  return sides && [sides.from.roleId, sides.from.side, sides.to.roleId, sides.to.side];
}

function listVisible() {
  return choices.visibleSkills.map(({ skill }) => skill.name);
}

const names = workshop.skills.map(({ name }) => name);
const standard = [planner, 'current', planner, 'desired'];

function removeAllRoles(map: SkillsMap) {
  return { ok: true as const, map: { ...map, roles: [] } };
}

describe('the sides', () => {
  it('start with the first role, now and later', () => {
    expect(look()).toEqual(standard);
    const { result } = choices;
    expect(result).toMatchObject({ ok: true, analysis: { totalGap: 3, unratedCount: 1 } });
  });

  it('are absent without a document or roles', () => {
    const empty = new Session(createFakePlatform(), () => testTexts).gapChoices;
    session.document.change(removeAllRoles);
    for (const { sides, result, sortedSkills, visibleSkills } of [empty, choices]) {
      expect(sides).toBeUndefined();
      expect(result).toBeUndefined();
      expect(sortedSkills).toEqual([]);
      expect(visibleSkills).toEqual([]);
    }
    session.document.change((map) => addRole(map, { id: ids.unused, name: 'New' }));
    expect(look()).toEqual([ids.unused, 'current', ids.unused, 'desired']);
  });

  it('change with another role, and only on that side', () => {
    choices.chooseRole('to', supervisor);
    expect(look()).toEqual([planner, 'current', supervisor, 'desired']);
    expect(choices.result).toMatchObject({ ok: true, analysis: { totalGap: 6 } });
    choices.chooseRole('to', planner);
    choices.chooseRole('from', supervisor);
    // The supervisor has no current ratings.
    expect(look()).toEqual([supervisor, 'desired', planner, 'desired']);
  });

  it('change the kind of only one side', () => {
    choices.chooseRole('to', supervisor);
    choices.chooseKind('to', 'current');
    expect(look()).toEqual([planner, 'current', supervisor, 'current']);
    choices.chooseKind('from', 'desired');
    expect(look()).toEqual([planner, 'desired', supervisor, 'current']);
  });

  it('get the standard kinds back with another role, but not with the same one', () => {
    choices.chooseKind('from', 'desired');
    choices.chooseKind('to', 'current');
    choices.chooseRole('to', planner);
    expect(look()).toEqual([planner, 'desired', planner, 'current']);
    choices.chooseRole('to', supervisor);
    expect(look()).toEqual([planner, 'current', supervisor, 'desired']);
  });

  it('can be the same, which gives no outcome', () => {
    choices.chooseKind('to', 'current');
    expect(choices.result).toEqual({ ok: false, error: { code: 'same-side' } });
    expect(choices.sortedSkills).toEqual([]);
    expect(choices.visibleSkills).toEqual([]);
    choices.chooseKind('from', 'desired');
    expect(choices.result?.ok).toBe(true);
  });

  it('refuse a role that does not exist', () => {
    expect(() => choices.chooseRole('from', ids.unused)).toThrow('does not have this role');
    session.document.change(removeAllRoles);
    expect(() => choices.chooseRole('from', planner)).toThrow('does not have this role');
    expect(() => choices.chooseKind('from', 'desired')).toThrow('There are no roles');
  });

  it('follow the ratings as long as nobody chose a kind', () => {
    const place = { roleId: supervisor, skillId: workshopIds.planning, side: 'current' } as const;
    choices.chooseRole('from', supervisor);
    session.document.change((map) => setRating(map, place, workshop.levels[1]?.id ?? ''));
    expect(look()).toEqual([supervisor, 'current', planner, 'desired']);
    choices.chooseKind('from', 'current');
    session.document.change((map) => clearRating(map, place));
    expect(look()).toEqual([supervisor, 'current', planner, 'desired']);
  });
});

describe('a role that disappears', () => {
  it('makes place for the first role, and stays away after undo', () => {
    choices.chooseRole('to', supervisor);
    choices.chooseKind('to', 'current');
    session.document.change((map) => removeRole(map, supervisor));
    expect(look()).toEqual(standard);
    session.document.undo();
    expect(look()).toEqual(standard);
  });

  it('does not change the role on the other side', () => {
    session.document.change((map) => addRole(map, { id: ids.unused, name: 'New' }));
    choices.chooseRole('from', supervisor);
    choices.chooseRole('to', ids.unused);
    session.document.change((map) => removeRole(map, ids.unused));
    // Not the first role, which is what takes the place of a role that is gone.
    expect(look()).toEqual([supervisor, 'desired', planner, 'desired']);
  });

  it('can disappear by undo, on both sides', () => {
    session.document.change((map) => addRole(map, { id: ids.unused, name: 'New' }));
    choices.chooseRole('from', ids.unused);
    choices.chooseRole('to', ids.unused);
    session.document.undo();
    expect(look()).toEqual(standard);
  });

  it('can be the last one', () => {
    choices.chooseRole('to', supervisor);
    session.document.change(removeAllRoles);
    expect(look()).toBeUndefined();
    session.document.undo();
    expect(look()).toEqual(standard);
  });
});

describe('the order and the skills in the chart', () => {
  it('sorts the table, but never the chart', () => {
    const listSorted = () => choices.sortedSkills.map(({ skill }) => skill.name);
    expect(choices.order).toBe('skills');
    expect(listSorted()).toEqual(names);
    choices.order = 'gap';
    expect(listSorted()).toEqual([
      'Handling complaints',
      'Purchasing',
      'Planning',
      'Consulting',
      'Managing stock',
      'Reporting',
    ]);
    expect(listVisible()).toEqual(names);
  });

  it('leaves skills out of the chart, and never out of the table or the totals', () => {
    const { result } = choices;
    choices.setVisible(workshopIds.planning, false);
    choices.setVisible(workshopIds.complaints, false);
    expect(choices.isVisible(workshopIds.planning)).toBe(false);
    expect(choices.isVisible(workshopIds.stock)).toBe(true);
    expect(listVisible()).toEqual(names.slice(2));
    expect(choices.result).toEqual(result);
    expect(choices.sortedSkills).toHaveLength(6);
    choices.setVisible(workshopIds.complaints, true);
    expect(listVisible()).toEqual(names.toSpliced(1, 1));
  });

  it('can hide and show everything', () => {
    choices.hideAll();
    expect(listVisible()).toEqual([]);
    choices.setVisible(workshopIds.stock, true);
    expect(listVisible()).toEqual(['Managing stock']);
    choices.showAll();
    expect(listVisible()).toEqual(names);
  });

  it('remembers a hidden skill that is gone while everything is hidden', () => {
    const { document } = session;
    choices.setVisible(workshopIds.planning, false);
    document.change((map) => removeSkill(map, workshopIds.planning));
    choices.hideAll();
    document.undo();
    expect(listVisible()).toEqual([]);
    choices.setVisible(workshopIds.planning, true);
    expect(listVisible()).toEqual(['Planning']);
  });

  it('does not count skills that are gone, and shows new ones', () => {
    const { document } = session;
    choices.hideAll();
    document.change((map) => removeSkill(map, workshopIds.planning));
    document.change((map) => addSkill(map, { id: testId(98), name: 'New' }));
    expect(listVisible()).toEqual(['New']);
    document.undo();
    document.undo();
    expect(listVisible()).toEqual([]);
    choices.showAll();
    expect(listVisible()).toEqual(names);
  });
});

it('keeps the choices with every change, but not with another document', () => {
  const { document } = session;
  const choose = (skillId: Id) => {
    choices.chooseRole('to', supervisor);
    choices.chooseKind('to', 'current');
    choices.order = 'gap';
    choices.setVisible(skillId, false);
  };
  choose(workshopIds.planning);
  expect(document.map).toBe(workshop);
  expect(document.status).toBe('saved');
  expect(document.canUndo).toBe(false);

  document.change((map) => removeSkill(map, workshopIds.stock));
  document.undo();
  document.markSaved(workshop);
  expect(look()).toEqual([planner, 'current', supervisor, 'current']);
  expect(choices.order).toBe('gap');
  expect(listVisible()).toEqual(names.toSpliced(1, 1));

  // Also when it has the same roles and skills.
  document.replace(workshop, 'saved');
  expect(look()).toEqual(standard);
  expect(choices.order).toBe('skills');
  expect(listVisible()).toEqual(names);
});

describe('whether there is a chart', () => {
  it('needs three skills that are visible', () => {
    expect(choices.chartStatus).toBe('ready');
    choices.hideAll();
    expect(choices.chartStatus).toBe('too-many-hidden');
    choices.setVisible(workshopIds.stock, true);
    choices.setVisible(workshopIds.planning, true);
    expect(choices.chartStatus).toBe('too-many-hidden');
    choices.setVisible(workshopIds.complaints, true);
    expect(choices.chartStatus).toBe('ready');
  });

  it('is not possible with less than three skills, whatever is visible', () => {
    const { skills } = workshop;
    session.document.replace({ ...workshop, skills: skills.slice(0, 2) }, 'saved');
    expect(choices.chartStatus).toBe('too-few-skills');
    choices.hideAll();
    expect(choices.chartStatus).toBe('too-few-skills');
  });

  it('is crowded from 25 visible skills', () => {
    const plans = Array.from({ length: 25 }, () => ({ current: 1, desired: 2 }));
    session.document.replace(createScale(6, plans), 'saved');
    expect(choices.isCrowded).toBe(true);
    choices.setVisible(skillId(0), false);
    expect(choices.isCrowded).toBe(false);
  });
});
