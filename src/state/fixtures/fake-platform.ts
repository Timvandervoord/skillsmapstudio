import { vi } from 'vitest';
import { bakery } from '../../core/fixtures/bakery';
import { serialiseSkillsMap } from '../../core/skills-map-file';
import type { AutosaveStore } from '../../platform/autosave-store';
import type { FileStore, FileTarget } from '../../platform/file-store';
import type { ImageStore } from '../../platform/image-store';
import type { TabSlot } from '../../platform/tab-slot';
import type { Conversation, Question } from '../conversation.svelte';
import type { DocumentTexts } from '../file-actions';

/** Every part succeeds without a file or document, until a test says otherwise. */
export function createFakePlatform() {
  return {
    files: {
      open: vi.fn<FileStore['open']>().mockResolvedValue({ status: 'cancelled' }),
      save: vi.fn<FileStore['save']>().mockResolvedValue({ status: 'done', target: undefined }),
    },
    autosaves: {
      load: vi.fn<AutosaveStore['load']>().mockResolvedValue({ ok: true, document: undefined }),
      save: vi.fn<AutosaveStore['save']>().mockResolvedValue({ ok: true }),
      clear: vi.fn<AutosaveStore['clear']>().mockResolvedValue({ ok: true }),
    },
    images: { save: vi.fn<ImageStore['save']>().mockResolvedValue({ status: 'done' }) },
    hasSecureContext: vi.fn<() => boolean>().mockReturnValue(true),
    printPage: vi.fn<() => void>(),
    claimTabSlot: vi.fn<() => Promise<TabSlot>>().mockResolvedValue('acquired'),
  };
}

export function createFakeTarget() {
  return { write: vi.fn<FileTarget['write']>().mockResolvedValue({ status: 'done' }) };
}

export const testTexts: DocumentTexts = {
  fileName: 'mapping',
  rescueFileName: 'rescued',
  levels: [{ name: 'Low' }, { name: 'High', taskDescription: 'Hard' }],
  createCopyTitle: (title) => `Copy of ${title}`,
  example: serialiseSkillsMap(bakery),
};

/** Gives an answer that the test decides on later. */
export function hold<Value>() {
  let release: (value: Value) => void = () => {};
  const promise = new Promise<Value>((resolve) => (release = resolve));
  return { promise, release: (value: Value) => release(value) };
}

// From before a test replaces the timers.
const setRealTimeout = setTimeout;

/** Lets everything continue that does not wait for the user, a timer or the browser. */
export async function settle(): Promise<void> {
  await new Promise((resolve) => setRealTimeout(resolve));
}

function hasCode<Code extends Question['code']>(
  question: Question | undefined,
  code: Code,
): question is Extract<Question, { code: Code }> {
  return question?.code === code;
}

/** Waits for a question, which has to be this one. */
export async function findQuestion<Code extends Question['code']>(
  conversation: Conversation,
  code: Code,
): Promise<Extract<Question, { code: Code }>> {
  await settle();
  const { question } = conversation;
  if (!hasCode(question, code)) throw new Error(`Expected ${code}, not ${question?.code}`);
  return question;
}
