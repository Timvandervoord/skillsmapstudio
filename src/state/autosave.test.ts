import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AutosavedDocument, AutosaveResult } from '../platform/autosave-store';
import { Autosave } from './autosave.svelte';
import { createFakePlatform, hold, settle } from './fixtures/fake-platform';

let store: ReturnType<typeof createFakePlatform>['autosaves'];
let current: AutosavedDocument | undefined;
let autosave: Autosave;

const one: AutosavedDocument = { text: 'one', status: 'unsaved' };
const two: AutosavedDocument = { text: 'two', status: 'saved' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  store = createFakePlatform().autosaves;
  current = one;
  autosave = new Autosave(store, () => current);
});

afterEach(() => {
  vi.useRealTimers();
});

it('saves the newest version 500 ms after the last change', async () => {
  autosave.start();
  autosave.schedule();
  await vi.advanceTimersByTimeAsync(499);
  autosave.schedule();
  await vi.advanceTimersByTimeAsync(499);
  expect(store.save).not.toHaveBeenCalled();
  current = two;
  await vi.advanceTimersByTimeAsync(1);
  expect(store.save).toHaveBeenCalledExactlyOnceWith(two);
});

it('saves at once on request, but only when something changed', async () => {
  autosave.start();
  void autosave.flush();
  expect(store.save).not.toHaveBeenCalled();
  autosave.schedule();
  void autosave.flush();
  // Without waiting, because the page can be closing.
  expect(store.save).toHaveBeenCalledExactlyOnceWith(one);
  void autosave.flush();
  await vi.advanceTimersByTimeAsync(1000);
  expect(store.save).toHaveBeenCalledOnce();
});

it('does nothing without a document', async () => {
  current = undefined;
  autosave.start();
  autosave.schedule();
  await autosave.flush();
  expect(store.save).not.toHaveBeenCalled();
});

it('does nothing before it starts', async () => {
  autosave.schedule();
  void autosave.flush();
  await vi.advanceTimersByTimeAsync(1000);
  expect(store.save).not.toHaveBeenCalled();
  expect(autosave.problem).toBeUndefined();
});

it.each(['other-tab', 'no-tab-lock', 'off-until-reload'] as const)(
  'never saves with %s',
  async (problem) => {
    autosave.refuse(problem);
    autosave.schedule();
    void autosave.flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(store.save).not.toHaveBeenCalled();
    expect(autosave.problem).toBe(problem);
  },
);

it.each(['full', 'unavailable'] as const)('reports %s until saving succeeds', async (error) => {
  store.save.mockResolvedValueOnce({ ok: false, error });
  autosave.start();
  autosave.schedule();
  await vi.advanceTimersByTimeAsync(500);
  expect(autosave.problem).toBe(error);
  autosave.schedule();
  expect(autosave.problem).toBe(error);
  await vi.advanceTimersByTimeAsync(500);
  expect(autosave.problem).toBeUndefined();
});

it('tries a failed save again when the page hides or closes', async () => {
  store.save.mockResolvedValueOnce({ ok: false, error: 'full' });
  autosave.start();
  autosave.schedule();
  await autosave.flush();
  await autosave.flush();
  expect(store.save).toHaveBeenCalledTimes(2);
  await autosave.flush();
  expect(store.save).toHaveBeenCalledTimes(2);
  expect(autosave.problem).toBeUndefined();
});

it('listens to the newest answer when saves overlap', async () => {
  const slow = hold<AutosaveResult>();
  store.save.mockReturnValueOnce(slow.promise);
  autosave.start();
  autosave.schedule();
  void autosave.flush();
  autosave.schedule();
  await autosave.flush();
  slow.release({ ok: false, error: 'unavailable' });
  await settle();
  expect(autosave.problem).toBeUndefined();
  await autosave.flush();
  expect(store.save).toHaveBeenCalledTimes(2);
});

it('reports a failure while a newer save still waits', async () => {
  const slow = hold<AutosaveResult>();
  store.save.mockResolvedValueOnce({ ok: false, error: 'unavailable' });
  store.save.mockReturnValueOnce(slow.promise);
  autosave.start();
  autosave.schedule();
  void autosave.flush();
  autosave.schedule();
  void autosave.flush();
  await settle();
  expect(autosave.problem).toBe('unavailable');
  slow.release({ ok: true });
  await settle();
  expect(autosave.problem).toBeUndefined();
});
