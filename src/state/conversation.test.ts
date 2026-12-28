import { beforeEach, expect, it, vi } from 'vitest';
import { Conversation } from './conversation.svelte';
import { findQuestion, hold, settle } from './fixtures/fake-platform';

let conversation: Conversation;

beforeEach(() => {
  conversation = new Conversation();
});

function askToOpen(): Promise<'continue' | 'cancel'> {
  return conversation.ask((answer) => ({ code: 'choose-file', answer }));
}

it('does one action at a time', async () => {
  const slow = hold<undefined>();
  const first = conversation.run(() => slow.promise);
  expect(conversation.isBusy).toBe(true);
  const second = vi.fn(async () => {});
  await conversation.run(second);
  expect(second).not.toHaveBeenCalled();
  slow.release(undefined);
  await first;
  expect(conversation.isBusy).toBe(false);
  await conversation.run(second);
  expect(second).toHaveBeenCalledOnce();
});

it('is ready for another action after an error', async () => {
  const action = conversation.run(async () => {
    void askToOpen();
    throw new Error('Mistake');
  });
  await expect(action).rejects.toThrow('Mistake');
  expect([conversation.isBusy, conversation.question]).toEqual([false, undefined]);
});

it('shows a question until there is an answer, and ignores a second answer', async () => {
  const first = askToOpen();
  const question = await findQuestion(conversation, 'choose-file');
  question.answer('continue');
  expect(conversation.question).toBeUndefined();
  expect(await first).toBe('continue');

  const second = askToOpen();
  question.answer('cancel');
  (await findQuestion(conversation, 'choose-file')).answer('continue');
  expect(await second).toBe('continue');
});

it('shows a notice until the user closes it or starts another action', async () => {
  conversation.tell({ code: 'copy-too-large' });
  expect(conversation.notice).toEqual({ code: 'copy-too-large' });
  conversation.dismissNotice();
  expect(conversation.notice).toBeUndefined();
  conversation.tell({ code: 'copy-too-large' });
  await conversation.run(settle);
  expect(conversation.notice).toBeUndefined();
});
