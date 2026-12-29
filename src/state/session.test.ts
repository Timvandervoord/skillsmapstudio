import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bakery } from '../core/fixtures/bakery';
import { updateMapping } from '../core/mapping-operations';
import { serialiseSkillsMap } from '../core/skills-map-file';
import type { AutosavedDocument, AutosaveLoadResult } from '../platform/autosave-store';
import { createFakePlatform, findQuestion, hold, testTexts } from './fixtures/fake-platform';
import { Session } from './session.svelte';

const bakeryText = serialiseSkillsMap(bakery);

let platform: ReturnType<typeof createFakePlatform>;
let session: Session;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  platform = createFakePlatform();
  session = new Session(platform, () => testTexts);
});

afterEach(() => {
  vi.useRealTimers();
});

function store(document: AutosavedDocument): void {
  platform.autosaves.load.mockResolvedValue({ ok: true, document });
}

/** Waits long enough for every automatic save. */
async function wait(): Promise<void> {
  await vi.advanceTimersByTimeAsync(1000);
}

describe('starting', () => {
  it('has no document the first time, and keeps the next one', async () => {
    const starting = session.start();
    expect(session.isReady).toBe(false);
    await starting;
    expect(session.isReady).toBe(true);
    expect(session.document.map).toBeUndefined();
    expect(session.autosave.problem).toBeUndefined();

    await session.actions.create();
    await wait();
    expect(platform.autosaves.save).toHaveBeenCalledExactlyOnceWith({
      text: serialiseSkillsMap(session.document.map ?? bakery),
      inFile: false,
    });
  });

  it.each([
    [true, 'saved'],
    [false, 'unsaved'],
  ])('shows the document again, with in a file: %s', async (inFile, status) => {
    store({ text: bakeryText, inFile });
    await session.start();
    expect(session.document.map).toEqual(bakery);
    expect(session.document.status).toBe(status);
    await wait();
    expect(platform.autosaves.save).not.toHaveBeenCalled();
  });

  it('still has nothing to lose in a new mapping after another visit', async () => {
    await session.start();
    await session.actions.create();
    await wait();
    const saved = platform.autosaves.save.mock.lastCall?.[0];
    if (!saved) throw new Error('Expected a save');
    store(saved);
    const next = new Session(platform, () => testTexts);
    await next.start();
    expect(next.document.status).toBe('new');
  });

  it('counts changed levels in an empty mapping as work', async () => {
    const map = { ...bakery, title: '', description: '', skills: [], roles: [] };
    store({ text: serialiseSkillsMap(map), inFile: false });
    await session.start();
    expect(session.document.status).toBe('unsaved');
  });

  it.each([
    ['a description', { description: 'Text' }],
    ['skills', { skills: bakery.skills }],
    ['roles', { roles: [{ ...bakery.roles[0], ratings: { current: {}, desired: {} } }] }],
  ])('counts %s without a title as work, also when it was never changed', async (_, content) => {
    const empty = { ...bakery, title: '', description: '', skills: [], roles: [] };
    const map = { ...empty, updatedAt: bakery.createdAt, ...content };
    store({ text: JSON.stringify(map), inFile: false });
    await session.start();
    expect(session.document.map).toEqual(map);
    expect(session.document.status).toBe('unsaved');
  });

  it('counts a copy of a new mapping as work', async () => {
    await session.start();
    await session.actions.create();
    await session.actions.copy();
    await wait();
    const saved = platform.autosaves.save.mock.lastCall?.[0];
    if (!saved) throw new Error('Expected a save');
    store(saved);
    const next = new Session(platform, () => testTexts);
    await next.start();
    expect(next.document.status).toBe('unsaved');
  });

  it('waits with every file action', async () => {
    const loading = hold<AutosaveLoadResult>();
    platform.autosaves.load.mockReturnValue(loading.promise);
    const starting = session.start();
    await session.actions.create();
    expect(session.document.map).toBeUndefined();
    loading.release({ ok: true, document: { text: bakeryText, inFile: true } });
    await starting;
    expect(session.document.map).toEqual(bakery);
  });
});

describe('without the slot', () => {
  it.each([
    ['taken', 'other-tab'],
    ['unavailable', 'no-tab-lock'],
  ] as const)('does not read or write when it is %s', async (slot, problem) => {
    platform.claimTabSlot.mockResolvedValue(slot);
    store({ text: bakeryText, inFile: false });
    await session.start();
    expect(session.isReady).toBe(true);
    expect(session.document.map).toBeUndefined();
    await session.actions.create();
    await session.autosave.flush();
    await wait();
    expect(platform.autosaves.load).not.toHaveBeenCalled();
    expect(platform.autosaves.save).not.toHaveBeenCalled();
    expect(session.autosave.problem).toBe(problem);
  });
});

describe('when the storage fails', () => {
  it.each(['unavailable', 'full'] as const)(
    'starts without a question after %s, and never replaces what can still be there',
    async (error) => {
      platform.autosaves.load.mockResolvedValue({ ok: false, error });
      await session.start();
      expect(session.isReady).toBe(true);
      expect(session.document.map).toBeUndefined();
      expect(session.autosave.problem).toBe('off-until-reload');

      await session.actions.create();
      await wait();
      await session.autosave.flush();
      expect(platform.autosaves.load).toHaveBeenCalledOnce();
      expect(platform.autosaves.save).not.toHaveBeenCalled();
      expect(session.autosave.problem).toBe('off-until-reload');
    },
  );
});

describe('with an unreadable document', () => {
  it.each([
    ['the storage does not know it', { ok: false, error: 'unreadable', text: 'raw' }],
    ['parsing refuses it', { ok: true, document: { text: 'raw', inFile: true } }],
  ] as const)('first saves the raw text when %s', async (_, loaded) => {
    platform.autosaves.load.mockResolvedValue(loaded);
    const starting = session.start();
    let question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question).toMatchObject({ rawText: 'unsaved', error: undefined });

    question.answer('start-over');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question.rawText).toBe('unsaved');

    platform.files.save.mockResolvedValueOnce({ status: 'cancelled' });
    question.answer('save-text');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question.rawText).toBe('unsaved');

    platform.files.save.mockResolvedValueOnce({ status: 'failed', error: 'write-failed' });
    question.answer('save-text');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question).toMatchObject({ rawText: 'unsaved', error: 'write-failed' });

    question.answer('save-text');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question).toMatchObject({ rawText: 'saved', error: undefined });
    expect(platform.files.save).toHaveBeenLastCalledWith('rescued.skillsmap.json', 'raw');
    expect(session.isReady).toBe(false);

    question.answer('start-over');
    await starting;
    expect(session.isReady).toBe(true);
    expect(session.document.map).toBeUndefined();
    await wait();
    expect(platform.autosaves.save).not.toHaveBeenCalled();
    await session.actions.create();
    await wait();
    expect(platform.autosaves.save).toHaveBeenCalledOnce();
  });

  it('does not trust the file any more when saving the text again fails', async () => {
    store({ text: 'raw', inFile: false });
    const starting = session.start();
    (await findQuestion(session.conversation, 'unreadable-document')).answer('save-text');
    let question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question.rawText).toBe('saved');

    platform.files.save.mockResolvedValueOnce({ status: 'cancelled' });
    question.answer('save-text');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question.rawText).toBe('saved');

    platform.files.save.mockResolvedValueOnce({ status: 'failed', error: 'write-failed' });
    question.answer('save-text');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question).toMatchObject({ rawText: 'unsaved', error: 'write-failed' });
    question.answer('start-over');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(session.isReady).toBe(false);
    question.answer('continue-without-autosave');
    await starting;
  });

  it('can go on without automatic saving, but only after saving the text failed', async () => {
    store({ text: 'raw', inFile: false });
    platform.files.save.mockResolvedValue({ status: 'failed', error: 'write-failed' });
    const starting = session.start();
    let question = await findQuestion(session.conversation, 'unreadable-document');
    question.answer('continue-without-autosave');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(session.isReady).toBe(false);

    question.answer('save-text');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question).toMatchObject({ rawText: 'unsaved', error: 'write-failed' });
    question.answer('start-over');
    question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question).toMatchObject({ rawText: 'unsaved', error: 'write-failed' });

    question.answer('continue-without-autosave');
    await starting;
    expect(session.isReady).toBe(true);
    expect(session.autosave.problem).toBe('off-until-reload');
    await session.actions.create();
    await wait();
    await session.autosave.flush();
    expect(platform.autosaves.save).not.toHaveBeenCalled();
    expect(platform.autosaves.clear).not.toHaveBeenCalled();
  });

  it('can start over at once when there is no text', async () => {
    platform.autosaves.load.mockResolvedValue({ ok: false, error: 'unreadable', text: undefined });
    const starting = session.start();
    const question = await findQuestion(session.conversation, 'unreadable-document');
    expect(question.rawText).toBe('absent');
    question.answer('start-over');
    await starting;
    expect(session.isReady).toBe(true);
    expect(platform.files.save).not.toHaveBeenCalled();
  });

  it('asks before it leaves out what it does not know', async () => {
    store({ text: bakeryText.replace('{', '{ "color": "red",'), inFile: false });
    const starting = session.start();
    const question = await findQuestion(session.conversation, 'open-warnings');
    expect(question).toMatchObject({ warnings: ['unknown-fields'], source: 'browser' });
    question.answer('continue');
    await starting;
    expect(session.document.map).toEqual(bakery);
  });

  it('can keep the text when the user does not want to leave anything out', async () => {
    const text = bakeryText.replace('{', '{ "color": "red",');
    store({ text, inFile: false });
    const starting = session.start();
    (await findQuestion(session.conversation, 'open-warnings')).answer('cancel');
    (await findQuestion(session.conversation, 'unreadable-document')).answer('save-text');
    (await findQuestion(session.conversation, 'unreadable-document')).answer('start-over');
    await starting;
    expect(platform.files.save).toHaveBeenCalledExactlyOnceWith('rescued.skillsmap.json', text);
    expect(session.document.map).toBeUndefined();
  });
});

describe('automatic saving', () => {
  beforeEach(async () => {
    store({ text: bakeryText, inFile: true });
    await session.start();
  });

  it('follows changes, undo and saving in a file', async () => {
    const { document } = session;
    document.change((map) => updateMapping(map, { title: 'Shop' }));
    await wait();
    document.undo();
    await wait();
    document.redo();
    await session.actions.save();
    await wait();
    const saved = platform.autosaves.save.mock.calls.map(([{ text, inFile }]) => ({
      title: text.includes('"Shop"') ? 'Shop' : 'Bakery',
      inFile,
    }));
    expect(saved).toEqual([
      { title: 'Shop', inFile: false },
      { title: 'Bakery', inFile: true },
      { title: 'Shop', inFile: true },
    ]);
  });
});

it('keeps what the matrix shows until another document is open', async () => {
  await session.start();
  session.document.replace(bakery, 'saved');
  expect(session.ratingView).toBe('both');
  session.ratingView = 'desired';
  session.document.change((map) => updateMapping(map, { title: 'Shop' }));
  session.document.undo();
  expect(session.ratingView).toBe('desired');
  await session.actions.copy();
  expect(session.ratingView).toBe('both');
});
