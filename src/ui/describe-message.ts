import type { UseCount } from '../core/level-operations';
import { hasVisibleText } from '../core/visible-text';
import type { Texts } from '../i18n/en';
import type { Notice, Question } from '../state/conversation.svelte';
import { formatLevel, type Option } from './describe-level';
import { describePlace } from './describe-place';

export interface MessageAction {
  label: string;
  run: () => void;
}

/** Something that the user has to choose in the window before confirming. */
export interface MessageChoice {
  label: string;
  /** The first one is empty, because nothing is chosen at the start. */
  options: Option[];
  /** Explains that there is no choice yet. */
  missing: string;
  /** Tells what a choice leads to. */
  describe: (value: string) => string | undefined;
  /** Comes before the actions. Never runs without a choice. */
  confirm: { label: string; run: (value: string) => void };
}

/** What a window shows. */
export interface MessageContent {
  heading: string;
  paragraphs: string[];
  /** The first one is the most likely choice, and never loses work that undo cannot bring back. */
  actions: MessageAction[];
  choice?: MessageChoice;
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
        ...(outcomes > 0 ? [count(outcomes, texts.counts.outcomes)] : []),
        ...(ratings > 0 ? [count(ratings, texts.counts.ratings)] : []),
        ...(hasDescription ? [texts.description] : []),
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
    case 'remove-role': {
      const words = texts.removeRole;
      const { ratings, hasDescription } = question.content;
      const content = [
        ...listUse({ ratings, outcomes: 0 }, texts.counts),
        ...(hasDescription ? [texts.description] : []),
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
    case 'move-level': {
      const { heading, goes, to, used, keeps, gaps, move } = texts.moveLevel;
      const { onLowest, undo } = texts.changeLevel;
      const { moves, use, newOnLowest } = question;
      const effect = [
        `${used} ${joinWords(listUse(use, texts.counts), texts.and)}.`,
        use.ratings + use.outcomes === 1 ? keeps.one : keeps.other,
        // Without a rating there is no gap that can change.
        ...(use.ratings > 0 ? [gaps] : []),
      ].join(' ');
      return {
        heading,
        paragraphs: [
          ...moves.map((level) => `“${level.name}” ${goes} ${level.from} ${to} ${level.to}.`),
          effect,
          ...(newOnLowest > 0 ? [count(newOnLowest, onLowest)] : []),
          undo,
        ],
        actions: [{ label: move, run: () => question.answer('move') }],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'remove-level': {
      const { heading, unused } = texts.removeLevel;
      const { onLowest, undo } = texts.changeLevel;
      return {
        heading,
        paragraphs: [`“${question.name}” ${unused}`, count(question.newOnLowest, onLowest), undo],
        actions: [{ label: texts.remove, run: () => question.answer('remove') }],
        cancel: { label: texts.cancel, run: () => question.answer('cancel') },
      };
    }
    case 'replace-level':
      return describeReplacing(question, texts);
    case 'unreadable-document':
      return describeUnreadableDocument(question, texts.unreadableDocument);
  }
}

function count(amount: number, { one, other }: { one: string; other: string }): string {
  return `${amount} ${amount === 1 ? one : other}`;
}

function listUse({ ratings, outcomes }: UseCount, counts: Texts['dialogs']['counts']): string[] {
  return [
    ...(ratings > 0 ? [count(ratings, counts.ratings)] : []),
    ...(outcomes > 0 ? [count(outcomes, counts.outcomes)] : []),
  ];
}

function describeReplacing(
  { name, isLowest, use, replacements, answer }: Extract<Question, { code: 'replace-level' }>,
  texts: Texts['dialogs'],
): MessageContent {
  const words = texts.removeLevel;
  const { onLowest, noneOnLowest, undo } = texts.changeLevel;
  const matters = replacements.some(({ newOnLowest }) => newOnLowest > 0);
  return {
    heading: words.heading,
    paragraphs: [
      `“${name}” ${words.used} ${joinWords(listUse(use, texts.counts), texts.and)}.`,
      ...(isLowest ? [words.nextLowest] : []),
      words.replace,
      undo,
    ],
    actions: [],
    choice: {
      label: words.replacement,
      options: [
        { value: '', label: words.choose },
        ...replacements.map((replacement) => ({
          value: replacement.level.id,
          label: formatLevel(replacement),
        })),
      ],
      missing: words.missing,
      describe: (value) => {
        const chosen = replacements.find(({ level }) => level.id === value);
        if (!chosen || !matters) return undefined;
        // Also when it is none, so that the user hears that another choice made a difference.
        return chosen.newOnLowest > 0 ? count(chosen.newOnLowest, onLowest) : noneOnLowest;
      },
      confirm: { label: texts.remove, run: (replacementId) => answer({ replacementId }) },
    },
    cancel: { label: texts.cancel, run: () => answer('cancel') },
  };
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
  { dialogs, places, radarChart }: Pick<Texts, 'dialogs' | 'places' | 'radarChart'>,
): MessageContent {
  const close = { label: dialogs.close, run: dismiss };
  if (notice.code === 'copy-too-large') {
    const { heading, body } = dialogs.copyTooLarge;
    return { heading, paragraphs: [body], actions: [], cancel: close };
  }
  if (notice.code === 'image-failed') {
    const paragraphs = [radarChart.failures[notice.error]];
    return { heading: dialogs.imageFailed, paragraphs, actions: [], cancel: close };
  }
  const { heading, causes, place, work } = dialogs.openFailed;
  const where = describePlace(notice.error.path, places);
  const paragraphs = [causes[notice.error.code]];
  if (where) paragraphs.push(`${place} ${where}.`);
  if (hasDocument) paragraphs.push(work);
  return { heading, paragraphs, actions: [], cancel: close };
}
