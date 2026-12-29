import { describe, expect, it, vi } from 'vitest';
import { bakery, ids } from '../core/fixtures/bakery';
import { languages } from '../core/language';
import { translations } from '../i18n/index';
import type { Question } from '../state/conversation.svelte';
import { describeNotice, describeQuestion } from './describe-message';

type UnreadableDocument = Extract<Question, { code: 'unreadable-document' }>;

describe.each(languages)('in %s', (language) => {
  const { dialogs, places, radarChart } = translations[language];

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
    {
      code: 'remove-role',
      name: 'Baker',
      content: { ratings: 1, hasDescription: false },
      answer: vi.fn(),
    },
    {
      code: 'move-level',
      moves: [{ name: 'Some', from: 0, to: 1 }],
      use: { ratings: 1, outcomes: 0 },
      newOnLowest: 0,
      answer: vi.fn(),
    },
    { code: 'remove-level', name: 'None', newOnLowest: 1, answer: vi.fn() },
    {
      code: 'replace-level',
      name: 'Some',
      isLowest: false,
      use: { ratings: 1, outcomes: 0 },
      replacements: [],
      answer: vi.fn(),
    },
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
      describeNotice({ code: 'open-failed', error }, hasDocument, dismiss, translations[language]);
    const { causes, place, work } = dialogs.openFailed;
    const where = `${place} skill 2, ${places.fields.name}.`;

    expect(describeFailure(true).paragraphs).toEqual([causes['blank-name'], where, work]);
    expect(describeFailure(false).paragraphs).toEqual([causes['blank-name'], where]);
    describeFailure(true).cancel?.run();
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it.each(['image-failed', 'write-failed'] as const)('tells about an image: %s', (error) => {
    const dismiss = vi.fn();
    const notice = { code: 'image-failed', error } as const;
    const content = describeNotice(notice, true, dismiss, translations[language]);
    expect(content.heading).toBe(dialogs.imageFailed);
    expect(content.paragraphs).toEqual([radarChart.failures[error]]);
    content.cancel?.run();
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

describe('removing a role', () => {
  const describeRole = (language: 'nl' | 'en', ratings: number, hasDescription: boolean) =>
    describeQuestion(
      {
        code: 'remove-role',
        name: 'Baker',
        content: { ratings, hasDescription },
        answer: vi.fn(),
      },
      translations[language].dialogs,
    ).paragraphs;

  it.each([
    ['nl', 2, true, '“Baker” heeft 2 inschattingen en een omschrijving.'],
    ['nl', 1, false, '“Baker” heeft 1 inschatting.'],
    ['en', 0, true, '“Baker” has a description.'],
    ['en', 2, false, '“Baker” has 2 ratings.'],
  ] as const)('tells in %s what goes with it: %i, %s', (language, ratings, description, text) => {
    const paragraphs = describeRole(language, ratings, description);
    expect(paragraphs[0]).toBe(text);
    expect(paragraphs.at(-1)).toContain(translations[language].actions.undo);
  });
});

describe('changing levels', () => {
  const lowest = {
    nl: {
      one: '1 leeruitkomst komt op het laagste niveau terecht en verschijnt daardoor nooit als ontbrekend in de gapanalyse.',
      two: '2 leeruitkomsten komen op het laagste niveau terecht en verschijnen daardoor nooit als ontbrekend in de gapanalyse.',
    },
    en: {
      one: '1 learning outcome ends up on the lowest level, and so never appears as missing in the gap analysis.',
      two: '2 learning outcomes end up on the lowest level, and so never appear as missing in the gap analysis.',
    },
  };

  const describeMove = (language: 'nl' | 'en', ratings: number, outcomes: number, low: number) =>
    describeQuestion(
      {
        code: 'move-level',
        moves: [
          { name: 'Some', from: 1, to: 0 },
          { name: 'None', from: 0, to: 1 },
        ],
        use: { ratings, outcomes },
        newOnLowest: low,
        answer: vi.fn(),
      },
      translations[language].dialogs,
    ).paragraphs;

  it.each([
    ['nl', '“Some” gaat van 1 naar 0.', '“None” gaat van 0 naar 1.'],
    ['en', '“Some” goes from 1 to 0.', '“None” goes from 0 to 1.'],
  ] as const)('tells in %s which number every level gets', (language, first, second) => {
    expect(describeMove(language, 3, 1, 1).slice(0, 2)).toEqual([first, second]);
  });

  it.each([
    [
      'nl',
      3,
      2,
      'Deze niveaus zijn gekozen bij 3 inschattingen en 2 leeruitkomsten. Die houden hun niveau, maar krijgen een ander nummer. Daardoor kunnen gaps veranderen.',
    ],
    [
      'nl',
      1,
      0,
      'Deze niveaus zijn gekozen bij 1 inschatting. Die houdt hetzelfde niveau, maar krijgt een ander nummer. Daardoor kunnen gaps veranderen.',
    ],
    // Without ratings there are no gaps that can change.
    [
      'nl',
      0,
      1,
      'Deze niveaus zijn gekozen bij 1 leeruitkomst. Die houdt hetzelfde niveau, maar krijgt een ander nummer.',
    ],
    [
      'en',
      3,
      2,
      'These levels are used by 3 ratings and 2 learning outcomes. Those keep their level, but get another number. This can change gaps.',
    ],
    [
      'en',
      1,
      0,
      'These levels are used by 1 rating. It keeps its level, but gets another number. This can change gaps.',
    ],
    [
      'en',
      0,
      2,
      'These levels are used by 2 learning outcomes. Those keep their level, but get another number.',
    ],
  ] as const)(
    'tells in %s what changes for %i ratings and %i outcomes',
    (language, ratings, outcomes, text) => {
      expect(describeMove(language, ratings, outcomes, 0)[2]).toBe(text);
    },
  );

  it.each(languages)('mentions the lowest level in %s only when that matters', (language) => {
    const { undo } = translations[language].actions;
    expect(describeMove(language, 1, 1, 1)).toContain(lowest[language].one);
    expect(describeMove(language, 1, 2, 2)).toContain(lowest[language].two);
    expect(describeMove(language, 1, 2, 0)).toHaveLength(4);
    expect(describeMove(language, 1, 2, 0).at(-1)).toContain(undo);
  });

  it.each(languages)('tells in %s why removing an unused level matters', (language) => {
    const answer = vi.fn();
    const { paragraphs, actions } = describeQuestion(
      { code: 'remove-level', name: 'None', newOnLowest: 2, answer },
      translations[language].dialogs,
    );
    expect(paragraphs[0]).toContain('“None”');
    expect(paragraphs[1]).toBe(lowest[language].two);
    expect(paragraphs.at(-1)).toContain(translations[language].actions.undo);
    actions.forEach(({ run }) => run());
    expect(answer).toHaveBeenCalledExactlyOnceWith('remove');
  });

  const describeReplacing = (
    language: 'nl' | 'en',
    newOnLowest: [number, number],
    answer: Extract<Question, { code: 'replace-level' }>['answer'] = vi.fn(),
    isLowest = false,
  ) =>
    describeQuestion(
      {
        code: 'replace-level',
        name: 'Some',
        isLowest,
        use: { ratings: 3, outcomes: 1 },
        replacements: bakery.levels.flatMap((level, rank) =>
          level.id === ids.some
            ? []
            : [{ level, rank, newOnLowest: newOnLowest[rank === 0 ? 0 : 1] }],
        ),
        answer,
      },
      translations[language].dialogs,
    );

  it('lets the user choose a replacement, with nothing chosen at the start', () => {
    const answer = vi.fn();
    const { paragraphs, actions, choice } = describeReplacing('en', [1, 0], answer);
    expect(paragraphs[0]).toBe('“Some” is used by 3 ratings and 1 learning outcome.');
    expect(describeReplacing('nl', [1, 0]).paragraphs[0]).toBe(
      '“Some” is in gebruik bij 3 inschattingen en 1 leeruitkomst.',
    );
    expect(actions).toEqual([]);
    expect(choice?.options).toEqual([
      { value: '', label: 'Choose a level' },
      { value: ids.none, label: '0 None' },
      { value: ids.all, label: '2 All' },
    ]);
    choice?.confirm.run(ids.all);
    expect(answer).toHaveBeenCalledExactlyOnceWith({ replacementId: ids.all });
  });

  it.each(languages)('tells in %s what each replacement does to the lowest level', (language) => {
    const { choice } = describeReplacing(language, [2, 0]);
    const { noneOnLowest } = translations[language].dialogs.changeLevel;
    expect(choice?.describe('')).toBeUndefined();
    expect(choice?.describe(ids.none)).toBe(lowest[language].two);
    expect(choice?.describe(ids.all)).toBe(noneOnLowest);
  });

  it.each([
    ['nl', 'Zonder dit niveau wordt het niveau erboven het laagste.'],
    ['en', 'Without this level, the level above it becomes the lowest.'],
  ] as const)('tells in %s which level becomes the lowest, if that changes', (language, text) => {
    expect(describeReplacing(language, [1, 1], vi.fn(), true).paragraphs).toContain(text);
    expect(describeReplacing(language, [1, 1], vi.fn(), false).paragraphs).not.toContain(text);
  });

  it('says nothing about the lowest level when no replacement matters for it', () => {
    const { choice } = describeReplacing('en', [0, 0]);
    expect(choice?.describe(ids.none)).toBeUndefined();
  });
});
