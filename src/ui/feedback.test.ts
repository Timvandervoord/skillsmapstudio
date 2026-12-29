import { beforeEach, expect, it } from 'vitest';
import { bakery } from '../core/fixtures/bakery';
import { updateMapping } from '../core/mapping-operations';
import { createFakePlatform, hold, testTexts } from '../state/fixtures/fake-platform';
import { Session } from '../state/session.svelte';
import { Feedback } from './feedback.svelte';

let session: Session;
let feedback: Feedback<string>;

beforeEach(() => {
  session = new Session(createFakePlatform(), () => testTexts);
  session.document.replace(bakery, 'saved');
  feedback = new Feedback(session);
});

function change(): void {
  session.document.change((map) => updateMapping(map, { title: 'New' }));
}

it('shows a change until the document changes again', () => {
  change();
  feedback.tell('added');
  expect(feedback.change).toBe('added');
  session.document.undo();
  expect(feedback.change).toBeUndefined();
  // The same version again, but the message is old.
  session.document.redo();
  expect(feedback.change).toBeUndefined();
});

it('shows a refusal only in its place, until something else happens', () => {
  feedback.refuse('here', { code: 'too-many' });
  expect(feedback.findRefusal('here')).toEqual({ code: 'too-many' });
  expect(feedback.findRefusal('there')).toBeUndefined();
  feedback.clear();
  expect(feedback.findRefusal('here')).toBeUndefined();
  feedback.refuse('here', { code: 'too-many' });
  change();
  expect(feedback.findRefusal('here')).toBeUndefined();
});

it('tells that another action runs only as long as it does', async () => {
  const saving = hold<undefined>();
  const action = session.conversation.run(() => saving.promise);
  feedback.refuse('here', { code: 'busy' });
  expect(feedback.findRefusal('here')).toEqual({ code: 'busy' });
  expect(feedback.findRefusal('there')).toBeUndefined();
  saving.release(undefined);
  await action;
  expect(feedback.findRefusal('here')).toBeUndefined();
  const next = hold<undefined>();
  const nextAction = session.conversation.run(() => next.promise);
  expect(feedback.findRefusal('here')).toBeUndefined();
  next.release(undefined);
  await nextAction;

  // The action can already be over when the user hears about it.
  feedback.refuse('here', { code: 'busy' });
  expect(feedback.findRefusal('here')).toBeUndefined();
});
