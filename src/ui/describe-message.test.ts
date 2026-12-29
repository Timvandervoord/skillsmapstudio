import { describe, expect, it, vi } from 'vitest';
import { languages } from '../core/language';
import { translations } from '../i18n/index';
import type { Question } from '../state/conversation.svelte';
import { describeNotice, describeQuestion } from './describe-message';

type UnreadableDocument = Extract<Question, { code: 'unreadable-document' }>;

describe.each(languages)('in %s', (language) => {
  const { dialogs, places } = translations[language];

  it.each<Question>([
    { code: 'unsaved-work', nextStep: 'replace', answer: vi.fn() },
    { code: 'unsaved-work', nextStep: 'copy', answer: vi.fn() },
    { code: 'open-warnings', warnings: ['unknown-fields'], source: 'file', answer: vi.fn() },
    { code: 'open-warnings', warnings: ['unknown-fields'], source: 'browser', answer: vi.fn() },
    { code: 'choose-file', answer: vi.fn() },
    { code: 'save-failed', error: 'write-failed', place: 'same-file', answer: vi.fn() },
    { code: 'save-failed', error: 'not-allowed', place: 'new-place', answer: vi.fn() },
  ])('lets the user cancel $code', (question) => {
    describeQuestion(question, dialogs).cancel?.run();
    expect(question.answer).toHaveBeenCalledExactlyOnceWith('cancel');
  });

  // The other answers would only repeat the question.
  it.each<[UnreadableDocument['rawText'], UnreadableDocument['error'], string[]]>([
    ['absent', undefined, ['start-over']],
    ['unsaved', undefined, ['save-text']],
    ['unsaved', 'write-failed', ['save-text', 'continue-without-autosave']],
    ['saved', undefined, ['start-over', 'save-text']],
  ])('offers what is possible when the text is %s with error %s', (rawText, error, choices) => {
    const answer = vi.fn();
    const content = describeQuestion(
      { code: 'unreadable-document', rawText, error, answer },
      dialogs,
    );
    content.actions.forEach(({ run }) => run());
    expect(answer.mock.calls.flat()).toEqual(choices);
    expect(content.cancel).toBeUndefined();
  });

  it('warns that a chosen file can be empty only when that is possible', () => {
    const describeFailure = (place: 'same-file' | 'new-place') =>
      describeQuestion(
        { code: 'save-failed', error: 'write-failed', place, answer: vi.fn() },
        dialogs,
      ).paragraphs;
    expect(describeFailure('new-place')).toContain(dialogs.saveFailed['new-place']);
    expect(describeFailure('same-file')).not.toContain(dialogs.saveFailed['new-place']);
  });

  it('tells what is wrong with a file, where, and that the work is still there', () => {
    const error = { code: 'blank-name' as const, path: ['skills', 1, 'name'] };
    const dismiss = vi.fn();
    const describeFailure = (hasDocument: boolean) =>
      describeNotice({ code: 'open-failed', error }, hasDocument, dismiss, { dialogs, places });
    const { causes, place, work } = dialogs.openFailed;
    const where = `${place} skill 2, ${places.fields.name}.`;

    expect(describeFailure(true).paragraphs).toEqual([causes['blank-name'], where, work]);
    expect(describeFailure(false).paragraphs).toEqual([causes['blank-name'], where]);
    describeFailure(true).cancel?.run();
    expect(dismiss).toHaveBeenCalledOnce();
  });
});
