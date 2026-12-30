import { copySkillsMap } from '../core/copy-skills-map';
import { createFileName } from '../core/file-name';
import { limits } from '../core/limits';
import type { SkillsMap } from '../core/schema';
import { createId, createSkillsMap, type LevelTexts } from '../core/skills-map';
import { measureSkillsMap, parseSkillsMap, serialiseSkillsMap } from '../core/skills-map-file';
import type { FileStore, FileTarget, OpenResult, SaveResult } from '../platform/file-store';
import type { Conversation } from './conversation.svelte';
import { getCurrentTime } from './current-time';
import type { OpenDocument } from './open-document.svelte';

/** Texts in the language of the interface that end up in a document or a file name. */
export interface DocumentTexts {
  /** The name without extension of a file when the title gives none. */
  fileName: string;
  /** The same for the text of a document that does not open. */
  rescueFileName: string;
  /** For a new mapping, from low to high. */
  levels: readonly LevelTexts[];
  /** For a copy of a document with this title, which can be empty. */
  createCopyTitle: (title: string) => string;
  /** The text of a file with an example, which has to be valid. */
  example: string;
}

/**
 * What the user can do with files. An action does nothing while another one runs. When it is
 * cancelled or fails, the document stays as it was.
 *
 * Call an action directly from a click or key press: browsers only let the user choose a file
 * shortly after that.
 */
export class FileActions {
  /** The file of the document, if the browser can write to it again. */
  #target: FileTarget | undefined;
  /** The version that the user is willing to lose in this action. */
  #abandoned: SkillsMap | undefined;
  #isWriting = false;
  /** Whether this action wrote to a file since it was last set to false, or tried to. */
  #hasWritten = false;
  readonly #document: OpenDocument;
  readonly #files: FileStore;
  readonly #conversation: Conversation;
  readonly #getTexts: () => DocumentTexts;

  constructor(
    document: OpenDocument,
    files: FileStore,
    conversation: Conversation,
    getTexts: () => DocumentTexts,
  ) {
    this.#document = document;
    this.#files = files;
    this.#conversation = conversation;
    this.#getTexts = getTexts;
  }

  /**
   * Whether a file is being saved. Includes choosing a place, because an existing file is empty from
   * that moment. Not reactive.
   */
  get isWriting(): boolean {
    return this.#isWriting;
  }

  /** Starts a new mapping. */
  create(): Promise<void> {
    return this.#run(async () => {
      if (!(await this.#canReplace('replace'))) return;
      const levels = this.#getTexts().levels.map((level) => ({ ...level, id: createId() }));
      const map = createSkillsMap({ id: createId(), now: getCurrentTime(), levels });
      this.#document.replace(map, 'new');
      this.#target = undefined;
    });
  }

  /** Lets the user choose a file and opens it. */
  open(): Promise<void> {
    return this.#run(async () => {
      if (!(await this.#canReplace('replace'))) return;
      const file = await this.#chooseFile();
      if (file.status === 'cancelled') return;
      if (file.status === 'failed') {
        const error = { code: file.error, path: [] };
        return this.#conversation.tell({ code: 'open-failed', error });
      }
      const result = parseSkillsMap(file.text);
      if (!result.ok) {
        return this.#conversation.tell({ code: 'open-failed', error: result.error });
      }
      const { map, warnings } = result;
      if (warnings.length > 0) {
        const choice = await this.#conversation.ask<'continue' | 'cancel'>((answer) => ({
          code: 'open-warnings',
          warnings,
          source: 'file',
          answer,
        }));
        if (choice === 'cancel') return;
      }
      // Again, because the document can have changed while the user chose a file.
      this.#hasWritten = false;
      if (!(await this.#canReplace('replace'))) return;
      // Saving just now can have changed the file that was read before that. Then the text is an old
      // version, and writing it to that file would destroy the newer work.
      this.#document.replace(map, this.#hasWritten ? 'unsaved' : 'saved');
      this.#target = this.#hasWritten ? undefined : file.target;
    });
  }

  /**
   * Opens the example, which the user can change like any other mapping.
   *
   * @throws when the example is not valid, before anything changes
   */
  openExample(): Promise<void> {
    return this.#run(async () => {
      const result = parseSkillsMap(this.#getTexts().example);
      if (!result.ok) throw new Error(`The example is not valid: ${result.error.code}`);
      if (!(await this.#canReplace('replace'))) return;
      // With new ids, because everybody starts with the same file.
      const { title } = result.map;
      const map = copySkillsMap(result.map, { title, now: getCurrentTime(), createId });
      this.#document.replace(map, 'new');
      this.#target = undefined;
    });
  }

  /** Saves in the file of the document, or in a new place when there is none. */
  save(): Promise<void> {
    return this.#run(async () => {
      await this.#write(this.#target);
    });
  }

  /** Saves in a new place. */
  saveAs(): Promise<void> {
    return this.#run(async () => {
      await this.#write(undefined);
    });
  }

  /** Continues with a copy of the document, which is not in a file yet. */
  copy(): Promise<void> {
    return this.#run(async () => {
      if (!(await this.#canReplace('copy'))) return;
      const { map } = this.#document;
      if (!map) return;
      const title = this.#getTexts().createCopyTitle(map.title);
      const copy = copySkillsMap(map, { title, now: getCurrentTime(), createId });
      if (measureSkillsMap(copy) > limits.fileBytes) {
        return this.#conversation.tell({ code: 'copy-too-large' });
      }
      this.#document.replace(copy, 'unsaved');
      this.#target = undefined;
    });
  }

  #run(action: () => Promise<void>): Promise<void> {
    return this.#conversation.run(async () => {
      this.#abandoned = undefined;
      await action();
    });
  }

  /** Tells whether the document can go. Asks for every version with work that is not in a file. */
  async #canReplace(nextStep: 'replace' | 'copy'): Promise<boolean> {
    while (this.#document.hasUnsavedWork && this.#document.map !== this.#abandoned) {
      const { map } = this.#document;
      const choice = await this.#conversation.ask<'save' | 'discard' | 'cancel'>((answer) => ({
        code: 'unsaved-work',
        nextStep,
        answer,
      }));
      if (choice === 'cancel') return false;
      if (choice === 'discard') this.#abandoned = map;
      else if (!(await this.#write(this.#target))) return false;
    }
    return true;
  }

  async #chooseFile(): Promise<OpenResult> {
    const result = await this.#files.open();
    if (result.status !== 'failed' || result.error !== 'not-allowed') return result;
    // Saving the previous document can take so long that the click does not count any more.
    const choice = await this.#conversation.ask<'continue' | 'cancel'>((answer) => ({
      code: 'choose-file',
      answer,
    }));
    return choice === 'continue' ? this.#files.open() : { status: 'cancelled' };
  }

  /**
   * Writes the document until it succeeds or the user stops.
   *
   * @param target the file to write to, or nothing for a new place
   * @returns whether a version was saved, which is not the newest if the document changed since
   */
  async #write(target: FileTarget | undefined): Promise<boolean> {
    const version = this.#document.map;
    if (!version) return false;
    this.#hasWritten = true;
    this.#isWriting = true;
    let result: SaveResult;
    try {
      result = await this.#send(version, target);
    } finally {
      this.#isWriting = false;
    }
    if (result.status === 'cancelled') return false;
    if (result.status === 'done') {
      this.#target = result.target;
      this.#document.markSaved(version);
      return true;
    }
    // Choosing an existing file empties it, and that can be the one that had the document.
    if (!target) this.#document.markFileLost();
    const choice = await this.#conversation.ask<'save-elsewhere' | 'cancel'>((answer) => ({
      code: 'save-failed',
      error: result.error,
      place: target ? 'same-file' : 'new-place',
      answer,
    }));
    return choice === 'save-elsewhere' && this.#write(undefined);
  }

  async #send(version: SkillsMap, target: FileTarget | undefined): Promise<SaveResult> {
    const text = serialiseSkillsMap(version);
    if (!target) {
      return this.#files.save(createFileName(version.title, this.#getTexts().fileName), text);
    }
    const result = await target.write(text);
    return result.status === 'done' ? { ...result, target } : result;
  }
}
