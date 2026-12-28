import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { updateMapping } from '../core/mapping-operations';
import type { SaveResult } from '../platform/file-store';
import { createFakePlatform, findQuestion, hold, testTexts } from './fixtures/fake-platform';
import { watchPage } from './page-events';
import { Session } from './session.svelte';

let platform: ReturnType<typeof createFakePlatform>;
let session: Session;
let stop: () => void;

beforeEach(async () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  platform = createFakePlatform();
  session = new Session(platform, () => testTexts);
  await session.start();
  await session.actions.create();
  stop = watchPage(session);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function close(): Event {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event;
}

function edit(title: string): void {
  session.document.change((map) => updateMapping(map, { title }));
}

it.each([
  ['visibilitychange', () => document.dispatchEvent(new Event('visibilitychange'))],
  ['pagehide', () => window.dispatchEvent(new Event('pagehide'))],
  ['beforeunload', close],
])('saves a change at once at %s', (_, dispatch) => {
  edit('Last');
  expect(platform.autosaves.save).not.toHaveBeenCalled();
  dispatch();
  expect(platform.autosaves.save).toHaveBeenCalledOnce();
  dispatch();
  expect(platform.autosaves.save).toHaveBeenCalledOnce();
});

it('lets the browser warn only when there is work that is not in a file', async () => {
  expect(close().defaultPrevented).toBe(false);
  edit('Work');
  expect(close().defaultPrevented).toBe(true);
  await session.actions.save();
  expect(close().defaultPrevented).toBe(false);
});

it('also lets the browser warn while a file is being written, which can be empty by then', async () => {
  await session.actions.save();
  const writing = hold<SaveResult>();
  platform.files.save.mockReturnValue(writing.promise);
  const action = session.actions.saveAs();
  expect(session.document.hasUnsavedWork).toBe(false);
  expect(close().defaultPrevented).toBe(true);
  writing.release({ status: 'done', target: undefined });
  await action;
  expect(close().defaultPrevented).toBe(false);
});

it('does not warn only because the app waits for an answer', async () => {
  await session.actions.save();
  platform.files.open.mockResolvedValue({ status: 'failed', error: 'not-allowed' });
  const action = session.actions.open();
  const question = await findQuestion(session.conversation, 'choose-file');
  expect(close().defaultPrevented).toBe(false);
  question.answer('cancel');
  await action;
});

it('stops', () => {
  stop();
  edit('Work');
  expect(close().defaultPrevented).toBe(false);
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('pagehide'));
  expect(platform.autosaves.save).not.toHaveBeenCalled();
});
