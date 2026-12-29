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
    {
      code: 'remove-skill',
      name: 'Baking',
      content: { outcomes: 1, ratings: 0, hasDescription: false },
      answer: vi.fn(),
    },
    { code: 'remove-outcome', title: 'Bakes', filledRows: 1, answer: vi.fn() },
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

describe('removing', () => {
  const describeSkill = (
    language: 'nl' | 'en',
    outcomes: number,
    ratings: number,
    hasDescription: boolean,
  ) =>
    describeQuestion(
      {
        code: 'remove-skill',
        name: '<b>Baking</b>',
        content: { outcomes, ratings, hasDescription },
        answer: vi.fn(),
      },
      translations[language].dialogs,
    ).paragraphs;
  const describeOutcome = (language: 'nl' | 'en', title: string, filledRows: number) =>
    describeQuestion(
      { code: 'remove-outcome', title, filledRows, answer: vi.fn() },
      translations[language].dialogs,
    ).paragraphs;

  it.each([
    ['nl', 2, 3, true, '2 leeruitkomsten, 3 inschattingen en een omschrijving'],
    ['nl', 1, 1, false, '1 leeruitkomst en 1 inschatting'],
    ['nl', 0, 0, true, 'een omschrijving'],
    ['en', 2, 3, true, '2 learning outcomes, 3 ratings and a description'],
    ['en', 1, 1, false, '1 learning outcome and 1 rating'],
    ['en', 0, 1, false, '1 rating'],
  ] as const)(
    'tells in %s what goes with a skill: %i, %i, %s',
    (language, outcomes, ratings, hasDescription, content) => {
      const verb = language === 'nl' ? 'heeft' : 'has';
      expect(describeSkill(language, outcomes, ratings, hasDescription)[0]).toBe(
        `“<b>Baking</b>” ${verb} ${content}.`,
      );
    },
  );

  it.each([
    ['nl', 'Bakt', 1, '“Bakt” heeft 1 regel met tekst.'],
    ['nl', '\u200b', 2, 'Deze leeruitkomst heeft 2 regels met tekst.'],
    ['en', 'Bakes', 2, '“Bakes” has 2 rows with text.'],
    ['en', '', 1, 'This learning outcome has 1 row with text.'],
  ] as const)(
    'tells in %s what goes with the learning outcome %j: %i',
    (language, title, filledRows, text) => {
      expect(describeOutcome(language, title, filledRows)[0]).toBe(text);
    },
  );

  it.each(languages)('mentions the undo button by its name in %s', (language) => {
    const { undo } = translations[language].actions;
    expect(describeSkill(language, 1, 0, false).at(-1)).toContain(undo);
    expect(describeOutcome(language, '', 1).at(-1)).toContain(undo);
  });

  it('removes only with the button for that', () => {
    const answer = vi.fn();
    const { actions } = describeQuestion(
      { code: 'remove-outcome', title: '', filledRows: 1, answer },
      translations.en.dialogs,
    );
    expect(actions.map(({ label }) => label)).toEqual(['Remove']);
    actions[0]?.run();
    expect(answer).toHaveBeenCalledExactlyOnceWith('remove');
  });
});
