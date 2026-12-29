import { beforeEach, describe, expect, it } from 'vitest';
import { bakery, ids, open } from '../core/fixtures/bakery';
import { addRole, removeRole, updateRole } from '../core/role-operations';
import { Conversation } from './conversation.svelte';
import { findQuestion, hold } from './fixtures/fake-platform';
import { OpenDocument } from './open-document.svelte';
import { RoleRemoval } from './role-removal';

let document: OpenDocument;
let conversation: Conversation;
let removal: RoleRemoval;

const withDriver = open(addRole(bakery, { id: ids.unused, name: 'Driver' }));

beforeEach(() => {
  document = new OpenDocument(() => {});
  document.replace(withDriver, 'saved');
  conversation = new Conversation();
  removal = new RoleRemoval(document, conversation);
});

const listRoleIds = () => document.map?.roles.map(({ id }) => id);

it('removes a role at once when nothing goes with it', async () => {
  const removing = removal.removeRole(ids.unused);
  expect(conversation.question).toBeUndefined();
  expect(listRoleIds()).toEqual([ids.baker, ids.seller]);
  expect(await removing).toBe('changed');
});

it('asks first when something goes with it, and comes back completely with undo', async () => {
  const removing = removal.removeRole(ids.baker);
  const question = await findQuestion(conversation, 'remove-role');
  expect(question).toMatchObject({
    name: 'Baker',
    content: { ratings: 4, hasDescription: false },
  });
  expect(document.map).toBe(withDriver);

  question.answer('remove');
  expect(await removing).toBe('changed');
  expect(conversation.isBusy).toBe(false);
  expect(listRoleIds()).toEqual([ids.seller, ids.unused]);

  document.undo();
  expect(document.map).toEqual(withDriver);
  expect(document.canUndo).toBe(false);
});

it('asks when only a description goes with it, and keeps the role after cancelling', async () => {
  const map = open(updateRole(withDriver, ids.unused, { description: 'Brings bread' }));
  document.replace(map, 'saved');
  const removing = removal.removeRole(ids.unused);
  (await findQuestion(conversation, 'remove-role')).answer('cancel');
  expect(await removing).toBe('kept');
  expect(document.map).toBe(map);
  expect(document.canUndo).toBe(false);
});

it('accepts that the role is gone already, before or after the question', async () => {
  const removing = removal.removeRole(ids.baker);
  const question = await findQuestion(conversation, 'remove-role');
  document.change((map) => removeRole(map, ids.baker));
  const { map } = document;
  question.answer('remove');
  expect(await removing).toBe('kept');
  expect(await removal.removeRole(ids.baker)).toBe('kept');
  expect(document.map).toBe(map);
});

describe('while another action runs', () => {
  it('tells that it cannot ask, but removes a role without content', async () => {
    const saving = hold<undefined>();
    const action = conversation.run(() => saving.promise);
    expect(await removal.removeRole(ids.baker)).toBe('busy');
    expect(conversation.question).toBeUndefined();
    expect(document.map).toBe(withDriver);
    expect(await removal.removeRole(ids.unused)).toBe('changed');
    saving.release(undefined);
    await action;
  });
});

it('removes nothing without a document', async () => {
  removal = new RoleRemoval(new OpenDocument(() => {}), conversation);
  expect(await removal.removeRole(ids.baker)).toBe('kept');
});
