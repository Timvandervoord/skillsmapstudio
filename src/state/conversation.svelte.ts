import type { UseCount } from '../core/level-operations';
import type { RankedLevel } from '../core/ranking';
import type { RoleContent } from '../core/role-operations';
import type { Id } from '../core/schema';
import type { SkillContent } from '../core/skill-operations';
import type { DocumentPath, ParseErrorCode, ParseWarning } from '../core/skills-map-file';
import type { OpenErrorCode, SaveErrorCode } from '../platform/file-store';
import type { ImageErrorCode } from '../platform/image-store';

/** A level that can take the place of another one. */
export interface Replacement extends RankedLevel {
  /** How many learning outcomes then end up on the lowest level and were not there yet. */
  newOnLowest: number;
}

/** A level that gets another rank. */
export interface LevelMove {
  name: string;
  from: number;
  to: number;
}

/** `answer` continues the action that asked. The answer has to follow a click or key press. */
export type Question =
  /**
   * The document has work that is not in a file, and something else takes its place.
   * - `replace`: another document. The work is gone when the user does not save it.
   * - `copy`: a copy of the document, which has the same work.
   */
  | {
      code: 'unsaved-work';
      nextStep: 'replace' | 'copy';
      answer: (choice: 'save' | 'discard' | 'cancel') => void;
    }
  /** The document can be opened, but not everything in it. `browser`: it was saved automatically. */
  | {
      code: 'open-warnings';
      warnings: readonly ParseWarning[];
      source: 'file' | 'browser';
      answer: (choice: 'continue' | 'cancel') => void;
    }
  /** The browser wants another click before it lets the user choose a file. */
  | { code: 'choose-file'; answer: (choice: 'continue' | 'cancel') => void }
  /**
   * - `same-file`: the file still has its old content.
   * - `new-place`: if the user chose an existing file, that can be empty now.
   */
  | {
      code: 'save-failed';
      error: SaveErrorCode;
      place: 'same-file' | 'new-place';
      answer: (choice: 'save-elsewhere' | 'cancel') => void;
    }
  /** Something goes with the skill. */
  | {
      code: 'remove-skill';
      name: string;
      content: SkillContent;
      answer: (choice: 'remove' | 'cancel') => void;
    }
  /** Rows with text go with the learning outcome. The title can be empty. */
  | {
      code: 'remove-outcome';
      title: string;
      filledRows: number;
      answer: (choice: 'remove' | 'cancel') => void;
    }
  /** Something goes with the role. */
  | {
      code: 'remove-role';
      name: string;
      content: RoleContent;
      answer: (choice: 'remove' | 'cancel') => void;
    }
  /** Ratings or learning outcomes get another rank, because their level or one that makes room moves. */
  | {
      code: 'move-level';
      /** Every level that gets another rank, first the one that the user moves. */
      moves: readonly LevelMove[];
      /** What has one of these levels. */
      use: UseCount;
      /** How many learning outcomes end up on the lowest level and were not there yet. */
      newOnLowest: number;
      answer: (choice: 'move' | 'cancel') => void;
    }
  /** Nothing uses the level, but without it learning outcomes end up on the lowest level. */
  | {
      code: 'remove-level';
      name: string;
      newOnLowest: number;
      answer: (choice: 'remove' | 'cancel') => void;
    }
  /** The level is in use, so removing it needs another level. */
  | {
      code: 'replace-level';
      name: string;
      /** Whether the level above it becomes the lowest. */
      isLowest: boolean;
      use: UseCount;
      /** From low to high, with the rank that they have now. */
      replacements: readonly Replacement[];
      answer: (choice: { replacementId: Id } | 'cancel') => void;
    }
  /**
   * At the start. `error` is why saving the text failed the last time. An answer that is not possible
   * only repeats the question:
   * - `start-over`: not as long as the text is `unsaved`.
   * - `continue-without-autosave`: only with an `error`. The browser keeps the text.
   */
  | {
      code: 'unreadable-document';
      rawText: 'absent' | 'unsaved' | 'saved';
      error: SaveErrorCode | undefined;
      answer: (choice: 'save-text' | 'start-over' | 'continue-without-autosave') => void;
    };

/** The result of an action that did not do what the user wanted. Nothing changed. */
export type Notice =
  | {
      code: 'open-failed';
      /** The path is empty when it is not about one place in the document. */
      error: { code: OpenErrorCode | ParseErrorCode; path: DocumentPath };
    }
  | { code: 'copy-too-large' }
  | { code: 'image-failed'; error: ImageErrorCode };

/** What the app asks and tells the user, for one action at a time. */
export class Conversation {
  #currentAction = $state.raw<object>();
  #question = $state.raw<Question>();
  #notice = $state.raw<Notice>();

  /** Whether an action runs. Until it ends, others do nothing. */
  get isBusy(): boolean {
    return this.#currentAction !== undefined;
  }

  /** Another object for every action that runs. */
  get currentAction(): object | undefined {
    return this.#currentAction;
  }

  get question(): Question | undefined {
    return this.#question;
  }

  get notice(): Notice | undefined {
    return this.#notice;
  }

  /** Runs an action, or does nothing when another one still runs. */
  async run(action: () => Promise<void>): Promise<void> {
    if (this.isBusy) return;
    this.#currentAction = {};
    this.#notice = undefined;
    try {
      await action();
    } finally {
      this.#currentAction = undefined;
      this.#question = undefined;
    }
  }

  /** Shows a question and waits for the answer. */
  ask<Choice>(createQuestion: (answer: (choice: Choice) => void) => Question): Promise<Choice> {
    return new Promise((resolve) => {
      const question = createQuestion((choice) => {
        // A second click on an old question must not close the next one.
        if (this.#question === question) this.#question = undefined;
        resolve(choice);
      });
      this.#question = question;
    });
  }

  tell(notice: Notice): void {
    this.#notice = notice;
  }

  dismissNotice(): void {
    this.#notice = undefined;
  }
}
