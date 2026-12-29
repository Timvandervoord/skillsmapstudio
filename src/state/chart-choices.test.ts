import { beforeEach, describe, expect, it } from 'vitest';
import { testId } from '../core/fixtures/bakery';
import { createScale, skillId } from '../core/fixtures/scale';
import { workshop, workshopIds } from '../core/fixtures/workshop';
import { addSkill, removeSkill } from '../core/skill-operations';
import type { ChartChoices } from './chart-choices.svelte';
import { createFakePlatform, testTexts } from './fixtures/fake-platform';
import { Session } from './session.svelte';

let session: Session;
let choices: ChartChoices;

// With a session, because that connects the choices to the document.
beforeEach(() => {
  session = new Session(createFakePlatform(), () => testTexts);
  session.document.replace(workshop, 'saved');
  choices = session.chartChoices;
});

function listVisible() {
  const skills = session.document.map?.skills ?? [];
  return choices.listVisible(skills.map((skill) => ({ skill }))).map(({ skill }) => skill.name);
}

const names = workshop.skills.map(({ name }) => name);

describe('the skills in the chart', () => {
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

  it('are the same for the gap analysis and the profile', () => {
    choices.setVisible(workshopIds.planning, false);
    const { gapChoices, profileChoices } = session;
    for (const { visibleSkills } of [gapChoices, profileChoices]) {
      expect(visibleSkills.map(({ skill }) => skill.name)).toEqual(
        names.filter((name) => name !== 'Planning'),
      );
    }
  });

  it('are all there again with another document', () => {
    choices.hideAll();
    session.document.replace(workshop, 'saved');
    expect(listVisible()).toEqual(names);
  });
});

describe('whether there is a chart', () => {
  it('needs three skills that are visible', () => {
    expect(choices.status).toBe('ready');
    choices.hideAll();
    expect(choices.status).toBe('too-many-hidden');
    choices.setVisible(workshopIds.stock, true);
    choices.setVisible(workshopIds.planning, true);
    expect(choices.status).toBe('too-many-hidden');
    choices.setVisible(workshopIds.complaints, true);
    expect(choices.status).toBe('ready');
  });

  it('is not possible with less than three skills, whatever is visible', () => {
    const { skills } = workshop;
    session.document.replace({ ...workshop, skills: skills.slice(0, 2) }, 'saved');
    expect(choices.status).toBe('too-few-skills');
    choices.hideAll();
    expect(choices.status).toBe('too-few-skills');
  });

  it('is crowded from 25 visible skills', () => {
    const plans = Array.from({ length: 25 }, () => ({ current: 1, desired: 2 }));
    session.document.replace(createScale(6, plans), 'saved');
    expect(choices.isCrowded).toBe(true);
    choices.setVisible(skillId(0), false);
    expect(choices.isCrowded).toBe(false);
  });
});

it('has no chart without a document', () => {
  const empty = new Session(createFakePlatform(), () => testTexts).chartChoices;
  empty.hideAll();
  expect(empty.status).toBe('too-few-skills');
  expect(empty.isCrowded).toBe(false);
});
