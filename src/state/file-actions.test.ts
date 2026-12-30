import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bakery } from '../core/fixtures/bakery';
import { limits } from '../core/limits';
import { updateMapping } from '../core/mapping-operations';
import { measureSkillsMap, parseSkillsMap, serialiseSkillsMap } from '../core/skills-map-file';
import type { OpenResult, SaveResult, WriteResult } from '../platform/file-store';
import { Conversation } from './conversation.svelte';
import { FileActions } from './file-actions';
import {
  createFakePlatform,
  createFakeTarget,
  findQuestion,
  hold,
  settle,
  testTexts,
} from './fixtures/fake-platform';
import { createLargeMap } from './fixtures/large-map';
import { OpenDocument } from './open-document.svelte';

let files: ReturnType<typeof createFakePlatform>['files'];
let document: OpenDocument;
let conversation: Conversation;
let actions: FileActions;

const other = { ...bakery, title: 'Library' };
const otherText = serialiseSkillsMap(other);

beforeEach(() => {
  files = createFakePlatform().files;
  document = new OpenDocument(() => {});
  conversation = new Conversation();
  actions = new FileActions(document, files, conversation, () => testTexts);
});

function edit(title: string): void {
  expect(document.change((map) => updateMapping(map, { title }))).toEqual({ ok: true });
}

/** Opens a document with a file, and changes it. */
async function openAndEdit(target = createFakeTarget()) {
  files.open.mockResolvedValueOnce({
    status: 'done',
    text: serialiseSkillsMap(bakery),
    target,
  });
  await actions.open();
  edit('Changed');
  return target;
}

/** Opens a document that the browser cannot write back to its file, so that saving asks for a place. */
async function openWithoutTarget(): Promise<void> {
  files.open.mockResolvedValueOnce({
    status: 'done',
    text: serialiseSkillsMap(bakery),
    target: undefined,
  });
  await actions.open();
}

function snapshot() {
  const { map, status, canUndo, canRedo } = document;
  return { map, status, canUndo, canRedo };
}

function getTitle(text: string | undefined): string | undefined {
  const result = parseSkillsMap(text ?? '');
  return result.ok ? result.map.title : undefined;
}

describe('creating', () => {
  it('starts a mapping with the levels of the interface, without work to lose', async () => {
    await actions.create();
    expect(document.map).toMatchObject({
      title: '',
      levels: [
        { name: 'Low', taskDescription: '' },
        { name: 'High', taskDescription: 'Hard' },
      ],
    });
    expect(document.status).toBe('new');
    expect(parseSkillsMap(serialiseSkillsMap(document.map ?? bakery)).ok).toBe(true);
  });

  it('does not write to the file of the previous document', async () => {
    const target = await openAndEdit();
    document.undo();
    await actions.create();
    await actions.save();
    expect(target.write).not.toHaveBeenCalled();
    expect(files.save).toHaveBeenCalledOnce();
  });

  it('does not ask anything when nothing would be lost', async () => {
    await actions.create();
    const { map } = document;
    await actions.create();
    expect(document.map).not.toBe(map);
  });
});

describe('opening', () => {
  it('replaces the document and starts a new history', async () => {
    await openAndEdit();
    document.undo();
    files.open.mockResolvedValue({ status: 'done', text: otherText, target: undefined });
    await actions.open();
    expect(snapshot()).toEqual({ map: other, status: 'saved', canUndo: false, canRedo: false });
  });

  it('changes nothing when the user cancels', async () => {
    await openAndEdit();
    document.undo();
    const before = snapshot();
    await actions.open();
    expect(snapshot()).toEqual(before);
    expect(conversation.notice).toBeUndefined();
  });

  it.each(['too-large', 'invalid-encoding', 'read-failed'] as const)(
    'reports %s and changes nothing',
    async (error) => {
      await openAndEdit();
      document.undo();
      const before = snapshot();
      files.open.mockResolvedValue({ status: 'failed', error });
      await actions.open();
      expect(snapshot()).toEqual(before);
      expect(conversation.notice).toEqual({
        code: 'open-failed',
        error: { code: error, path: [] },
      });
    },
  );

  it.each([
    ['{', 'invalid-json', []],
    ['{}', 'wrong-format', ['format']],
    [otherText.replace('"Baking"', '""'), 'blank-name', ['skills', 0, 'name']],
  ])('reports what is wrong in %.10s and changes nothing', async (text, code, path) => {
    const target = await openAndEdit();
    document.undo();
    const before = snapshot();
    files.open.mockResolvedValue({ status: 'done', text, target: createFakeTarget() });
    await actions.open();
    expect(snapshot()).toEqual(before);
    expect(conversation.notice).toEqual({ code: 'open-failed', error: { code, path } });
    // The old file is still the one to write to.
    await actions.save();
    expect(target.write).toHaveBeenCalledOnce();
  });

  describe('a file with a warning', () => {
    const text = otherText.replace('{', '{ "color": "red",');

    it.each(['continue', 'cancel'] as const)('first asks, and can %s', async (choice) => {
      await openAndEdit();
      document.undo();
      const before = snapshot();
      files.open.mockResolvedValue({ status: 'done', text, target: undefined });
      const action = actions.open();
      const question = await findQuestion(conversation, 'open-warnings');
      expect(question).toMatchObject({ warnings: ['unknown-fields'], source: 'file' });
      expect(snapshot()).toEqual(before);
      question.answer(choice);
      await action;
      if (choice === 'continue') expect(document.map).toEqual(other);
      else expect(snapshot()).toEqual(before);
    });
  });

  it('asks for another click when the browser wants one', async () => {
    files.open.mockResolvedValueOnce({ status: 'failed', error: 'not-allowed' });
    files.open.mockResolvedValueOnce({ status: 'done', text: otherText, target: undefined });
    const action = actions.open();
    (await findQuestion(conversation, 'choose-file')).answer('continue');
    await action;
    expect(document.map).toEqual(other);
  });

  it('can stop instead of another click, and reports a second refusal', async () => {
    files.open.mockResolvedValue({ status: 'failed', error: 'not-allowed' });
    const stopped = actions.open();
    (await findQuestion(conversation, 'choose-file')).answer('cancel');
    await stopped;
    expect(files.open).toHaveBeenCalledOnce();
    expect(conversation.notice).toBeUndefined();

    const refused = actions.open();
    (await findQuestion(conversation, 'choose-file')).answer('continue');
    await refused;
    expect(conversation.notice).toMatchObject({ error: { code: 'not-allowed' } });
  });
});

describe('opening the example', () => {
  const example = { ...bakery, createdAt: '2020-01-01T00:00:00.000Z' };

  function useExample(text: string): void {
    actions = new FileActions(document, files, conversation, () => ({
      ...testTexts,
      example: text,
    }));
  }

  it('starts with a copy of its own, without work to lose', async () => {
    useExample(serialiseSkillsMap(example));
    const before = new Date().toISOString();
    await actions.openExample();
    const { map } = document;
    expect(snapshot()).toMatchObject({ status: 'new', canUndo: false, canRedo: false });
    expect(map?.title).toBe('Bakery');
    expect(map?.skills.map(({ name }) => name)).toEqual(bakery.skills.map(({ name }) => name));
    expect(map?.id).not.toBe(bakery.id);
    expect(map?.skills[0]?.id).not.toBe(bakery.skills[0]?.id);
    expect(map && map.createdAt >= before).toBe(true);
    expect(map?.updatedAt).toBe(map?.createdAt);

    await actions.openExample();
    expect(document.map?.id).not.toBe(map?.id);
  });

  it('does not write to the file of the previous document', async () => {
    const target = await openAndEdit();
    document.undo();
    await actions.openExample();
    await actions.save();
    expect(target.write).not.toHaveBeenCalled();
    expect(files.save).toHaveBeenCalledOnce();
  });

  it('is a mistake in the app when the example is not valid, and changes nothing', async () => {
    const target = await openAndEdit();
    const before = snapshot();
    useExample('{}');
    await expect(actions.openExample()).rejects.toThrow('wrong-format');
    expect(snapshot()).toEqual(before);
    expect([conversation.question, conversation.notice]).toEqual([undefined, undefined]);
    expect(conversation.isBusy).toBe(false);
    expect(target.write).not.toHaveBeenCalled();
  });
});

describe('saving', () => {
  it('asks for a place the first time, and then writes to the same file', async () => {
    const target = createFakeTarget();
    files.save.mockResolvedValue({ status: 'done', target });
    await actions.create();
    edit('First: one');
    await actions.save();
    expect(files.save).toHaveBeenCalledExactlyOnceWith(
      'First one.skillsmap.json',
      serialiseSkillsMap(document.map ?? bakery),
    );
    expect(document.status).toBe('saved');
    edit('Second');
    await actions.save();
    expect(getTitle(target.write.mock.lastCall?.[0])).toBe('Second');
    expect(document.status).toBe('saved');
    edit('Third');
    await actions.save();
    expect(getTitle(target.write.mock.lastCall?.[0])).toBe('Third');
    expect(files.save).toHaveBeenCalledOnce();
  });

  it('downloads again when the browser cannot write to a file', async () => {
    await actions.create();
    await actions.save();
    await actions.save();
    expect(files.save).toHaveBeenCalledTimes(2);
    expect(files.save.mock.lastCall?.[0]).toBe('mapping.skillsmap.json');
  });

  it('goes on in the other place after writing to the same file failed', async () => {
    const first = await openAndEdit();
    const second = createFakeTarget();
    first.write.mockResolvedValue({ status: 'failed', error: 'write-failed' });
    files.save.mockResolvedValue({ status: 'done', target: second });
    const action = actions.save();
    (await findQuestion(conversation, 'save-failed')).answer('save-elsewhere');
    await action;
    await actions.save();
    expect(first.write).toHaveBeenCalledOnce();
    expect(files.save).toHaveBeenCalledOnce();
    expect(second.write).toHaveBeenCalledOnce();
  });

  it('does nothing without a document', async () => {
    await actions.save();
    await actions.copy();
    expect(files.save).not.toHaveBeenCalled();
    expect(document.map).toBeUndefined();
  });

  it.each([
    ['the same file', openAndEdit],
    ['a new place', openWithoutTarget],
  ])('changes nothing when saving in %s is cancelled', async (_, openDocument) => {
    const target = await openDocument();
    target?.write.mockResolvedValue({ status: 'cancelled' });
    files.save.mockResolvedValue({ status: 'cancelled' });
    const before = snapshot();
    await actions.save();
    expect(files.save).toHaveBeenCalledTimes(target ? 0 : 1);
    expect(snapshot()).toEqual(before);
    expect([conversation.question, conversation.notice]).toEqual([undefined, undefined]);
  });

  it('only counts the version that was written as saved', async () => {
    const target = await openAndEdit();
    const writing = hold<WriteResult>();
    target.write.mockReturnValue(writing.promise);
    const action = actions.save();
    edit('Later');
    writing.release({ status: 'done' });
    await action;
    expect(document.status).toBe('unsaved');
    document.undo();
    expect(document.status).toBe('saved');
  });

  it('offers another place when writing to the same file fails', async () => {
    const target = await openAndEdit();
    target.write.mockResolvedValue({ status: 'failed', error: 'write-failed' });
    const before = snapshot();
    const action = actions.save();
    const question = await findQuestion(conversation, 'save-failed');
    expect(question).toMatchObject({ error: 'write-failed', place: 'same-file' });
    expect(snapshot()).toEqual(before);
    edit('Newest');
    question.answer('save-elsewhere');
    await action;
    expect(files.save.mock.lastCall?.[0]).toBe('Newest.skillsmap.json');
    expect(getTitle(files.save.mock.lastCall?.[1])).toBe('Newest');
    expect(document.status).toBe('saved');
  });

  it('keeps the old file when the user does not want another place', async () => {
    const target = await openAndEdit();
    target.write.mockResolvedValueOnce({ status: 'failed', error: 'not-allowed' });
    const action = actions.save();
    (await findQuestion(conversation, 'save-failed')).answer('cancel');
    await action;
    expect(files.save).not.toHaveBeenCalled();
    expect(document.status).toBe('unsaved');
    await actions.save();
    expect(target.write).toHaveBeenCalledTimes(2);
    expect(document.status).toBe('saved');
  });

  it('still counts as saved when writing the same version to the same file fails', async () => {
    const target = await openAndEdit();
    document.undo();
    target.write.mockResolvedValue({ status: 'failed', error: 'write-failed' });
    const action = actions.save();
    (await findQuestion(conversation, 'save-failed')).answer('cancel');
    await action;
    expect(document.status).toBe('saved');
  });

  it.each([
    ['the same file', openAndEdit],
    ['a new place', openWithoutTarget],
  ])('tells that it writes only while saving in %s', async (_, openDocument) => {
    const target = await openDocument();
    const writing = hold<SaveResult>();
    target?.write.mockReturnValue(writing.promise);
    files.save.mockReturnValue(writing.promise);
    expect(actions.isWriting).toBe(false);
    const action = actions.save();
    expect(actions.isWriting).toBe(true);
    writing.release({ status: 'failed', error: 'write-failed' });
    const question = await findQuestion(conversation, 'save-failed');
    expect(actions.isWriting).toBe(false);
    question.answer('cancel');
    await action;
  });

  // The browser empties an existing file as soon as the user chooses it, perhaps the only one.
  it('does not trust the file any more when saving in a chosen place fails', async () => {
    await openWithoutTarget();
    expect(document.status).toBe('saved');
    files.save.mockResolvedValue({ status: 'failed', error: 'write-failed' });
    const action = actions.save();
    const question = await findQuestion(conversation, 'save-failed');
    expect(question).toMatchObject({ error: 'write-failed', place: 'new-place' });
    expect(document.status).toBe('unsaved');
    question.answer('cancel');
    await action;
    expect(document.map).toEqual(bakery);
  });
});

describe('copying', () => {
  it('opens a copy that is in no file, and leaves the old file alone', async () => {
    const target = await openAndEdit();
    document.undo();
    await actions.copy();
    expect(document.map?.title).toBe('Copy of Bakery');
    expect(document.map?.id).not.toBe(bakery.id);
    expect(snapshot()).toMatchObject({ status: 'unsaved', canUndo: false });
    await actions.save();
    expect(target.write).not.toHaveBeenCalled();
    expect(files.save).toHaveBeenCalledOnce();
  });

  it('allows a copy of exactly the maximum size', async () => {
    const added = 'Copy of '.length;
    document.replace(createLargeMap(limits.fileBytes - added), 'saved');
    await actions.copy();
    expect(measureSkillsMap(document.map ?? bakery)).toBe(limits.fileBytes);
  });

  it('refuses a copy that would be too large, and changes nothing', async () => {
    document.replace(createLargeMap(limits.fileBytes - 'Copy of '.length + 1), 'saved');
    const before = snapshot();
    await actions.copy();
    expect(snapshot()).toEqual(before);
    expect(conversation.notice).toEqual({ code: 'copy-too-large' });
  });
});

describe('with unsaved work', () => {
  const replacing = ['create', 'open', 'openExample', 'copy'] as const;

  beforeEach(() => {
    files.open.mockResolvedValue({ status: 'done', text: otherText, target: undefined });
  });

  it.each(replacing)('%s does nothing after cancel', async (name) => {
    const target = await openAndEdit();
    const before = snapshot();
    const action = actions[name]();
    (await findQuestion(conversation, 'unsaved-work')).answer('cancel');
    await action;
    expect(snapshot()).toEqual(before);
    expect(files.open).toHaveBeenCalledOnce();
    expect(target.write).not.toHaveBeenCalled();
  });

  it.each([
    ['create', 'replace'],
    ['open', 'replace'],
    ['openExample', 'replace'],
    ['copy', 'copy'],
  ] as const)('%s tells that the next step is to %s', async (name, nextStep) => {
    await openAndEdit();
    const action = actions[name]();
    const question = await findQuestion(conversation, 'unsaved-work');
    expect(question.nextStep).toBe(nextStep);
    question.answer('cancel');
    await action;
  });

  it.each(replacing)('%s goes on without saving after discard', async (name) => {
    const target = await openAndEdit();
    const { map } = document;
    const action = actions[name]();
    (await findQuestion(conversation, 'unsaved-work')).answer('discard');
    await action;
    expect(document.map?.title).toBe(
      { create: '', open: 'Library', openExample: 'Bakery', copy: 'Copy of Changed' }[name],
    );
    expect(document.map).not.toBe(map);
    expect(target.write).not.toHaveBeenCalled();
  });

  it.each(replacing)('%s goes on after saving', async (name) => {
    const target = await openAndEdit();
    const { map } = document;
    const action = actions[name]();
    (await findQuestion(conversation, 'unsaved-work')).answer('save');
    await action;
    expect(getTitle(target.write.mock.lastCall?.[0])).toBe('Changed');
    expect(document.map).not.toBe(map);
  });

  it.each(replacing)('%s stops when saving is cancelled', async (name) => {
    const target = await openAndEdit();
    target.write.mockResolvedValue({ status: 'cancelled' });
    const before = snapshot();
    const action = actions[name]();
    (await findQuestion(conversation, 'unsaved-work')).answer('save');
    await action;
    expect(snapshot()).toEqual(before);
    expect(files.open).toHaveBeenCalledOnce();
  });

  it.each(replacing)('%s stops when saving fails', async (name) => {
    const target = await openAndEdit();
    target.write.mockResolvedValue({ status: 'failed', error: 'write-failed' });
    const before = snapshot();
    const action = actions[name]();
    (await findQuestion(conversation, 'unsaved-work')).answer('save');
    (await findQuestion(conversation, 'save-failed')).answer('cancel');
    await action;
    expect(snapshot()).toEqual(before);
    expect(files.open).toHaveBeenCalledOnce();
  });

  it('links to the opened file when the old document was saved before choosing it', async () => {
    await openAndEdit();
    const opened = createFakeTarget();
    files.open.mockResolvedValue({ status: 'done', text: otherText, target: opened });
    const action = actions.open();
    (await findQuestion(conversation, 'unsaved-work')).answer('save');
    await action;
    expect(document.status).toBe('saved');
    await actions.save();
    expect(opened.write).toHaveBeenCalledOnce();
  });

  it('asks again when the document changed while it was being saved', async () => {
    const target = await openAndEdit();
    const writing = hold<WriteResult>();
    target.write.mockReturnValue(writing.promise);
    const action = actions.create();
    (await findQuestion(conversation, 'unsaved-work')).answer('save');
    await settle();
    edit('Later');
    writing.release({ status: 'done' });
    (await findQuestion(conversation, 'unsaved-work')).answer('cancel');
    await action;
    expect(document.map?.title).toBe('Later');
  });

  it('asks again when the document changed while the user chose a file', async () => {
    await openAndEdit();
    const choosing = hold<Awaited<ReturnType<typeof files.open>>>();
    files.open.mockReturnValue(choosing.promise);
    const action = actions.open();
    (await findQuestion(conversation, 'unsaved-work')).answer('discard');
    await settle();
    edit('Later');
    choosing.release({ status: 'done', text: otherText, target: undefined });
    (await findQuestion(conversation, 'unsaved-work')).answer('cancel');
    await action;
    expect(document.map?.title).toBe('Later');
  });

  describe('when saving comes after reading the file', () => {
    /** Reads a file, and changes the document before that is done. */
    async function openAndEditMeanwhile(target = createFakeTarget()) {
      await openAndEdit(target);
      document.undo();
      const choosing = hold<OpenResult>();
      const opened = createFakeTarget();
      files.open.mockReturnValue(choosing.promise);
      const action = actions.open();
      edit('Later');
      choosing.release({ status: 'done', text: otherText, target: opened });
      const question = await findQuestion(conversation, 'unsaved-work');
      return { action, opened, question };
    }

    // The save can have changed the file that was just read.
    async function expectNoLink(opened: ReturnType<typeof createFakeTarget>) {
      expect(document.map).toEqual(other);
      expect(document.status).toBe('unsaved');
      const { length } = files.save.mock.calls;
      await actions.save();
      expect(opened.write).not.toHaveBeenCalled();
      expect(files.save).toHaveBeenCalledTimes(length + 1);
    }

    it('does not trust what was read after saving in the file of the document', async () => {
      const target = createFakeTarget();
      const { action, opened, question } = await openAndEditMeanwhile(target);
      question.answer('save');
      await action;
      expect(getTitle(target.write.mock.lastCall?.[0])).toBe('Later');
      await expectNoLink(opened);
    });

    it('does not trust what was read after a failure and saving elsewhere', async () => {
      const target = createFakeTarget();
      target.write.mockResolvedValue({ status: 'failed', error: 'write-failed' });
      const { action, opened, question } = await openAndEditMeanwhile(target);
      question.answer('save');
      (await findQuestion(conversation, 'save-failed')).answer('save-elsewhere');
      await action;
      expect(getTitle(files.save.mock.lastCall?.[1])).toBe('Later');
      await expectNoLink(opened);
    });

    it('opens nothing when saving fails', async () => {
      const target = createFakeTarget();
      target.write.mockResolvedValue({ status: 'failed', error: 'write-failed' });
      const { action, question } = await openAndEditMeanwhile(target);
      question.answer('save');
      (await findQuestion(conversation, 'save-failed')).answer('cancel');
      await action;
      expect([document.map?.title, document.status]).toEqual(['Later', 'unsaved']);
    });

    it('still trusts it when nothing was written', async () => {
      const { action, opened, question } = await openAndEditMeanwhile();
      question.answer('discard');
      await action;
      expect([document.map, document.status]).toEqual([other, 'saved']);
      await actions.save();
      expect(opened.write).toHaveBeenCalledOnce();
    });
  });

  it('asks again the next time after discard led to nothing', async () => {
    await openAndEdit();
    files.open.mockResolvedValue({ status: 'cancelled' });
    const first = actions.open();
    (await findQuestion(conversation, 'unsaved-work')).answer('discard');
    await first;
    const second = actions.open();
    (await findQuestion(conversation, 'unsaved-work')).answer('cancel');
    await second;
  });
});

it('starts nothing while another action runs', async () => {
  await actions.create();
  edit('Changed');
  const { map } = document;
  const saving = hold<SaveResult>();
  files.save.mockReturnValue(saving.promise);
  const action = actions.save();
  await Promise.all([actions.create(), actions.open(), actions.save(), actions.copy()]);
  expect(files.save).toHaveBeenCalledOnce();
  expect(files.open).not.toHaveBeenCalled();
  expect(document.map).toBe(map);
  saving.release({ status: 'done', target: undefined });
  await action;
  await actions.save();
  expect(files.save).toHaveBeenCalledTimes(2);
});

// A browser only opens its window shortly after a click, so nothing slow can come first.
it('calls the browser right after the action or the answer', async () => {
  await actions.create();
  void actions.save();
  expect(files.save).toHaveBeenCalledOnce();
  await settle();
  edit('Changed');
  void actions.open();
  const question = await findQuestion(conversation, 'unsaved-work');
  vi.useFakeTimers();
  question.answer('discard');
  for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  vi.useRealTimers();
  expect(files.open).toHaveBeenCalledOnce();
});
