import { hasVisibleText } from '../core/visible-text';
import type { Texts } from '../i18n/en';
import type { Notice, Question } from '../state/conversation.svelte';
import { describePlace } from './describe-place';

export interface MessageAction {
  label: string;
  run: () => void;
}

/** What a window shows. */
export interface MessageContent {
  heading: string;
  paragraphs: string[];
  /** The first one is the most likely choice, and never loses work that undo cannot bring back. */
  actions: MessageAction[];
  /** Also for the Escape key. Without this, the user has to choose one of the actions. */
  cancel: MessageAction | undefined;
}

export function describeQuestion(question: Question, texts: Texts['dialogs']): MessageContent {
  switch (question.code) {
    case 'unsaved-work': {
      const { heading, save, discard } = texts.unsavedWork;
      return {
        heading,
        paragraphs: [texts.unsavedWork[question.nextStep]],
        actions: [
          { label: save, run: () => question.answer('save') },
          { label: discard, run: () => question.answer('discard') },
        ],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'open-warnings': {
      const words = texts.openWarnings[question.source];
      return {
        heading: words.heading,
        paragraphs: question.warnings.map((warning) => words[warning]),
        actions: [{ label: texts.openWarnings.open, run: () => question.answer('continue') }],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'choose-file': {
      const { heading, body, choose } = texts.chooseFile;
      return {
        heading,
        paragraphs: [body],
        actions: [{ label: choose, run: () => question.answer('continue') }],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'save-failed': {
      const words = texts.saveFailed;
      const label = question.place === 'same-file' ? words.saveElsewhere : words.saveAgain;
      return {
        heading: words.heading,
        paragraphs: [words[question.error], words[question.place]],
        actions: [{ label, run: () => question.answer('save-elsewhere') }],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'remove-skill': {
      const words = texts.removeSkill;
      const { outcomes, ratings, hasDescription } = question.content;
      const content = [
        ...(outcomes > 0 ? [count(outcomes, words.outcomes)] : []),
        ...(ratings > 0 ? [count(ratings, words.ratings)] : []),
        ...(hasDescription ? [words.description] : []),
      ];
      return {
        heading: words.heading,
        paragraphs: [
          `“${question.name}” ${texts.has} ${joinWords(content, texts.and)}.`,
          words.undo,
        ],
        actions: [{ label: texts.remove, run: () => question.answer('remove') }],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'remove-outcome': {
      const words = texts.removeOutcome;
      const subject = hasVisibleText(question.title) ? `“${question.title}”` : words.untitled;
      return {
        heading: words.heading,
        paragraphs: [
          `${subject} ${texts.has} ${count(question.filledRows, words.rows)}.`,
          words.undo,
        ],
        actions: [{ label: texts.remove, run: () => question.answer('remove') }],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'unreadable-document':
      return describeUnreadableDocument(question, texts.unreadableDocument);
  }
}

function count(amount: number, { one, other }: { one: string; other: string }): string {
  return `${amount} ${amount === 1 ? one : other}`;
}

/** Makes "a", "a and b" or "a, b and c". */
function joinWords(words: readonly string[], and: string): string {
  const start = words.slice(0, -1).join(', ');
  return [...(start ? [start, and] : []), ...words.slice(-1)].join(' ');
}

function describeUnreadableDocument(
  { rawText, error, answer }: Extract<Question, { code: 'unreadable-document' }>,
  texts: Texts['dialogs']['unreadableDocument'],
): MessageContent {
  const startOver = { label: texts.startOver, run: () => answer('start-over') };
  const actions = {
    absent: [startOver],
    unsaved: [{ label: texts.saveText, run: () => answer('save-text') }],
    saved: [startOver, { label: texts.saveTextAgain, run: () => answer('save-text') }],
  }[rawText];
  if (error) {
    actions.push({ label: texts.withoutAutosave, run: () => answer('continue-without-autosave') });
  }
  return {
    heading: texts.heading,
    paragraphs: [
      texts[rawText],
      ...(rawText === 'saved' ? [texts.use] : error ? [texts.failed] : []),
    ],
    actions,
    cancel: undefined,
  };
}

/** @param hasDocument whether there is work in the app that the user can worry about */
export function describeNotice(
  notice: Notice,
  hasDocument: boolean,
  dismiss: () => void,
  { dialogs, places }: Pick<Texts, 'dialogs' | 'places'>,
): MessageContent {
  const close = { label: dialogs.close, run: dismiss };
  if (notice.code === 'copy-too-large') {
    const { heading, body } = dialogs.copyTooLarge;
    return { heading, paragraphs: [body], actions: [], cancel: close };
  }
  const { heading, causes, place, work } = dialogs.openFailed;
  const where = describePlace(notice.error.path, places);
  const paragraphs = [causes[notice.error.code]];
  if (where) paragraphs.push(`${place} ${where}.`);
  if (hasDocument) paragraphs.push(work);
  return { heading, paragraphs, actions: [], cancel: close };
}
