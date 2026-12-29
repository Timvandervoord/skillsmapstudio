import { beforeEach, describe, expect, it } from 'vitest';
import { ids } from '../core/fixtures/bakery';
import { workshop, workshopIds } from '../core/fixtures/workshop';
import { addRole, clearRating, removeRole } from '../core/role-operations';
import type { SkillsMap } from '../core/schema';
import { buildProfile } from '../core/skills-profile';
import { createFakePlatform, testTexts } from './fixtures/fake-platform';
import type { ProfileChoices } from './profile-choices.svelte';
import { Session } from './session.svelte';

const { planner, supervisor, planning } = workshopIds;

let session: Session;
let choices: ProfileChoices;

// With a session, because that connects the choices to the document.
beforeEach(() => {
  session = new Session(createFakePlatform(), () => testTexts);
  session.document.replace(workshop, 'saved');
  choices = session.profileChoices;
});

function look() {
  const { profile } = choices;
  return profile && [profile.role.id, profile.side];
}

const standard = [planner, 'desired'];

function removeAllRoles(map: SkillsMap) {
  return { ok: true as const, map: { ...map, roles: [] } };
}

describe('the profile', () => {
  it('starts with the desired levels of the first role', () => {
    expect(look()).toEqual(standard);
    expect(choices.profile).toEqual(buildProfile(workshop, planner, 'desired'));
  });

  it('is absent without a document or roles', () => {
    const empty = new Session(createFakePlatform(), () => testTexts).profileChoices;
    session.document.change(removeAllRoles);
    for (const { profile, visibleSkills } of [empty, choices]) {
      expect(profile).toBeUndefined();
      expect(visibleSkills).toEqual([]);
    }
    session.document.change((map) => addRole(map, { id: ids.unused, name: 'New' }));
    expect(look()).toEqual([ids.unused, 'desired']);
  });

  it('keeps the chosen kind with another role', () => {
    choices.chooseRole(supervisor);
    expect(look()).toEqual([supervisor, 'desired']);
    choices.chooseKind('current');
    expect(look()).toEqual([supervisor, 'current']);
    choices.chooseRole(planner);
    expect(look()).toEqual([planner, 'current']);
    expect(choices.profile).toEqual(buildProfile(workshop, planner, 'current'));
  });

  it('refuses a role that does not exist', () => {
    expect(() => choices.chooseRole(ids.unused)).toThrow('does not have this role');
    expect(look()).toEqual(standard);
    session.document.change(removeAllRoles);
    expect(() => choices.chooseRole(planner)).toThrow('does not have this role');
    expect(() => choices.chooseKind('current')).toThrow('There are no roles');
  });

  it('follows the ratings', () => {
    const place = { roleId: planner, skillId: planning, side: 'desired' } as const;
    session.document.change((map) => clearRating(map, place));
    expect(choices.profile?.skills.find(({ skill }) => skill.id === planning)?.level).toBeNull();
  });

  it('has every skill, also the ones that are not in the chart', () => {
    session.chartChoices.setVisible(planning, false);
    expect(choices.profile?.skills).toHaveLength(6);
    expect(choices.visibleSkills).toHaveLength(5);
  });

  it('is on the side of the chart that belongs to its kind', () => {
    expect(choices.visibleSkills.every(({ from, to }) => from === undefined && to)).toBe(true);
    choices.chooseKind('current');
    expect(choices.visibleSkills.every(({ to }) => to === undefined)).toBe(true);
    const levels = choices.profile?.skills.map(({ level }) => level);
    expect(choices.visibleSkills.map(({ from }) => from)).toEqual(levels);
  });
});

describe('a role that disappears', () => {
  it('brings back the standard, also after undo', () => {
    choices.chooseRole(supervisor);
    choices.chooseKind('current');
    session.document.change((map) => removeRole(map, supervisor));
    expect(look()).toEqual(standard);
    session.document.undo();
    expect(look()).toEqual(standard);
  });

  it('can be the first or the last one', () => {
    choices.chooseKind('current');
    session.document.change((map) => removeRole(map, planner));
    expect(look()).toEqual([supervisor, 'desired']);
    choices.chooseKind('current');
    session.document.change(removeAllRoles);
    expect(look()).toBeUndefined();
    session.document.undo();
    expect(look()).toEqual([supervisor, 'desired']);
  });

  it('changes nothing when it is another role', () => {
    choices.chooseKind('current');
    session.document.change((map) => removeRole(map, supervisor));
    expect(look()).toEqual([planner, 'current']);
  });
});

it('keeps the choices with every change, but not with another document', () => {
  const { document } = session;
  choices.chooseRole(supervisor);
  choices.chooseKind('current');
  expect(document.map).toBe(workshop);
  expect(document.canUndo).toBe(false);
  document.change((map) => addRole(map, { id: ids.unused, name: 'New' }));
  document.undo();
  expect(look()).toEqual([supervisor, 'current']);
  // Also when it has the same roles.
  document.replace(workshop, 'saved');
  expect(look()).toEqual(standard);
});
