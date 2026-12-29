import { beforeEach, describe, expect, it } from 'vitest';
import { bakery, ids, open } from '../core/fixtures/bakery';
import type { OperationResult } from '../core/operation';
import type { SkillsMap } from '../core/schema';
import { addRow, removeOutcome, removeSkill, updateSkill } from '../core/skill-operations';
import { Conversation } from './conversation.svelte';
import { findQuestion, hold } from './fixtures/fake-platform';
import { OpenDocument } from './open-document.svelte';
import { SkillRemoval } from './skill-removal';

let document: OpenDocument;
let conversation: Conversation;
let removal: SkillRemoval;

beforeEach(() => {
  document = new OpenDocument(() => {});
  document.replace(bakery, 'saved');
  conversation = new Conversation();
  removal = new SkillRemoval(document, conversation);
});

function change(operation: (map: SkillsMap) => OperationResult): void {
  expect(document.change(operation)).toEqual({ ok: true });
}

const listSkillIds = () => document.map?.skills.map(({ id }) => id);

describe('a skill', () => {
  it('goes at once when nothing goes with it', async () => {
    const removing = removal.removeSkill(ids.cleaning);
    expect(conversation.question).toBeUndefined();
    expect(listSkillIds()).toEqual([ids.baking, ids.selling]);
    expect(await removing).toBe('removed');
  });

  it('goes at once also when another action runs', async () => {
    const saving = hold<undefined>();
    const action = conversation.run(() => saving.promise);
    expect(await removal.removeSkill(ids.cleaning)).toBe('removed');
    saving.release(undefined);
    await action;
  });

  it('asks first when something goes with it, and comes back completely with undo', async () => {
    const removing = removal.removeSkill(ids.baking);
    const question = await findQuestion(conversation, 'remove-skill');
    expect(question).toMatchObject({
      name: 'Baking',
      content: { outcomes: 2, ratings: 2, hasDescription: true },
    });
    expect(document.map).toBe(bakery);

    question.answer('remove');
    expect(await removing).toBe('removed');
    expect(conversation.isBusy).toBe(false);
    expect(listSkillIds()).toEqual([ids.selling, ids.cleaning]);
    expect(JSON.stringify(document.map)).not.toContain(ids.baking);

    document.undo();
    expect(document.map).toEqual(bakery);
    expect(document.canUndo).toBe(false);
  });

  it.each<[string, Partial<SkillsMap>, string]>([
    ['learning outcomes', { roles: [] }, ids.selling],
    [
      'ratings',
      { skills: bakery.skills.map((skill) => ({ ...skill, description: '', outcomes: [] })) },
      ids.baking,
    ],
  ])('asks when only %s go with it', async (_, content, skillId) => {
    document.replace({ ...bakery, ...content }, 'saved');
    const removing = removal.removeSkill(skillId);
    (await findQuestion(conversation, 'remove-skill')).answer('cancel');
    expect(await removing).toBe('kept');
  });

  it('asks when only a description goes with it', async () => {
    change((map) => updateSkill(map, ids.cleaning, { description: 'With water' }));
    const removing = removal.removeSkill(ids.cleaning);
    (await findQuestion(conversation, 'remove-skill')).answer('cancel');
    expect(await removing).toBe('kept');
  });

  it('stays after cancelling', async () => {
    const removing = removal.removeSkill(ids.baking);
    (await findQuestion(conversation, 'remove-skill')).answer('cancel');
    expect(await removing).toBe('kept');
    expect(document.map).toBe(bakery);
    expect(document.canUndo).toBe(false);
  });

  it('can be gone already, before or after the question', async () => {
    const removing = removal.removeSkill(ids.baking);
    const question = await findQuestion(conversation, 'remove-skill');
    change((map) => removeSkill(map, ids.baking));
    const { map } = document;
    question.answer('remove');
    expect(await removing).toBe('kept');
    expect(await removal.removeSkill(ids.baking)).toBe('kept');
    expect(document.map).toBe(map);
  });

  it('keeps other changes that were made during the question', async () => {
    const removing = removal.removeSkill(ids.baking);
    const question = await findQuestion(conversation, 'remove-skill');
    change((map) => updateSkill(map, ids.selling, { name: 'Counter' }));
    question.answer('remove');
    expect(await removing).toBe('removed');
    expect(document.map?.skills.map(({ name }) => name)).toEqual(['Counter', 'Cleaning']);
  });
});

describe('a learning outcome', () => {
  it('goes at once when it has no rows with text', async () => {
    document.replace(
      open(addRow(bakery, ids.cake, { id: ids.unused, type: 'skill', verb: ' ' })),
      'saved',
    );
    const removing = removal.removeOutcome(ids.cake);
    expect(conversation.question).toBeUndefined();
    expect(document.map?.skills[0]?.outcomes.map(({ id }) => id)).toEqual([ids.bread]);
    expect(await removing).toBe('removed');
  });

  it.each([
    ['remove', 'removed', [ids.cake]],
    ['cancel', 'kept', [ids.bread, ids.cake]],
  ] as const)('asks first when rows go with it: %s', async (choice, result, outcomeIds) => {
    const removing = removal.removeOutcome(ids.bread);
    const question = await findQuestion(conversation, 'remove-outcome');
    expect(question).toMatchObject({ title: 'Bakes bread', filledRows: 2 });
    question.answer(choice);
    expect(await removing).toBe(result);
    expect(document.map?.skills[0]?.outcomes.map(({ id }) => id)).toEqual(outcomeIds);
  });

  it('can be gone already, before or after the question', async () => {
    const removing = removal.removeOutcome(ids.bread);
    const question = await findQuestion(conversation, 'remove-outcome');
    change((map) => removeOutcome(map, ids.bread));
    question.answer('remove');
    expect(await removing).toBe('kept');
    expect(await removal.removeOutcome(ids.bread)).toBe('kept');
  });
});

it('tells that it cannot ask while another action runs, and works after that', async () => {
  const saving = hold<undefined>();
  const action = conversation.run(() => saving.promise);
  expect(await removal.removeSkill(ids.baking)).toBe('busy');
  expect(await removal.removeOutcome(ids.bread)).toBe('busy');
  expect(conversation.question).toBeUndefined();
  expect(document.map).toBe(bakery);

  saving.release(undefined);
  await action;
  const removing = removal.removeOutcome(ids.bread);
  (await findQuestion(conversation, 'remove-outcome')).answer('remove');
  expect(await removing).toBe('removed');
});

it('removes nothing without a document', async () => {
  removal = new SkillRemoval(new OpenDocument(() => {}), conversation);
  expect(await removal.removeSkill(ids.baking)).toBe('kept');
  expect(await removal.removeOutcome(ids.bread)).toBe('kept');
});
