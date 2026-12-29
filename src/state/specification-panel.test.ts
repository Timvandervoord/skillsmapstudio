import { beforeEach, expect, it } from 'vitest';
import { bakery, ids } from '../core/fixtures/bakery';
import { addSkill, removeSkill, updateSkill } from '../core/skill-operations';
import { serialiseSkillsMap } from '../core/skills-map-file';
import { createFakePlatform, testTexts } from './fixtures/fake-platform';
import { Session } from './session.svelte';

let platform: ReturnType<typeof createFakePlatform>;
let session: Session;

// With a session, because that connects the panel to the document.
beforeEach(() => {
  platform = createFakePlatform();
  session = new Session(platform, () => testTexts);
  session.document.replace(bakery, 'saved');
});

function look() {
  const { skill, isEditing } = session.panel;
  return [skill?.name, isEditing];
}

const closed = [undefined, false];

it('is closed until a skill opens, always to edit', () => {
  const { panel } = session;
  expect(look()).toEqual(closed);
  panel.open(ids.baking);
  expect(look()).toEqual(['Baking', true]);
  panel.stopEditing();
  expect(look()).toEqual(['Baking', false]);
  panel.startEditing();
  expect(look()).toEqual(['Baking', true]);

  panel.open(ids.selling);
  expect(look()).toEqual(['Selling', true]);
  panel.stopEditing();
  panel.open(ids.selling);
  expect(look()).toEqual(['Selling', true]);
  panel.stopEditing();
  panel.open(ids.baking);
  expect(look()).toEqual(['Baking', true]);
  panel.close();
  expect(look()).toEqual(closed);
  panel.open(ids.baking);
  expect(look()).toEqual(['Baking', true]);
});

it('does not change the document by opening a skill', () => {
  const { document, panel } = session;
  const { revision } = document;
  panel.open(ids.baking);
  expect(document.map).toBe(bakery);
  expect(document.revision).toBe(revision);
  expect(document.canUndo).toBe(false);
});

it('tells the interface every time that a skill opens, also when it is the same', () => {
  const { panel } = session;
  panel.open(ids.baking);
  const first = panel.opening;
  panel.stopEditing();
  panel.startEditing();
  expect(panel.opening).toBe(first);
  panel.open(ids.baking);
  expect(panel.opening).not.toBe(first);
});

it('cannot edit when it is closed', () => {
  session.panel.startEditing();
  expect(look()).toEqual(closed);
});

it('refuses a skill that does not exist', () => {
  expect(() => session.panel.open(ids.unused)).toThrow('The mapping does not have this skill');
  expect(look()).toEqual(closed);
});

it('shows changes, and stays as it is with undo, saving and changes elsewhere', async () => {
  const { document, panel } = session;
  panel.open(ids.baking);
  document.change((map) => updateSkill(map, ids.baking, { name: 'Pastry' }));
  expect(look()).toEqual(['Pastry', true]);
  await session.actions.save();
  document.change((map) => removeSkill(map, ids.selling));
  expect(look()).toEqual(['Pastry', true]);
  document.undo();
  document.undo();
  expect(look()).toEqual(['Baking', true]);
});

it('closes when the skill is removed, and stays closed when it comes back', () => {
  const { document, panel } = session;
  panel.open(ids.baking);
  document.change((map) => removeSkill(map, ids.baking));
  expect(look()).toEqual(closed);
  document.undo();
  expect(document.map).toBe(bakery);
  expect(look()).toEqual(closed);
});

it('closes when adding the skill is undone, and stays closed after redo', () => {
  const { document, panel } = session;
  document.change((map) => addSkill(map, { id: ids.unused, name: 'Planning' }));
  panel.open(ids.unused);
  document.undo();
  expect(look()).toEqual(closed);
  document.redo();
  expect(document.map?.skills.at(-1)?.name).toBe('Planning');
  expect(look()).toEqual(closed);
});

it('closes when a document opens, also when it has the same skill', async () => {
  session.panel.open(ids.baking);
  platform.files.open.mockResolvedValue({
    status: 'done',
    text: serialiseSkillsMap(bakery),
    target: undefined,
  });
  await session.actions.open();
  expect(session.document.map).toEqual(bakery);
  expect(look()).toEqual(closed);
});
