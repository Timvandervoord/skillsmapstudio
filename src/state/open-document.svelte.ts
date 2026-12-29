import { limits } from '../core/limits';
import type { OperationError, OperationResult } from '../core/operation';
import type { SkillsMap } from '../core/schema';
import { measureSkillsMap } from '../core/skills-map-file';
import { getCurrentTime } from './current-time';
import { hasSameContent } from './document-comparison';

/**
 * - `new`: made in the app and not changed, so there is nothing to lose.
 * - `saved`: the user has this version in a file.
 * - `unsaved`: there is work that is not in a file.
 */
export type DocumentStatus = 'new' | 'saved' | 'unsaved';

/** `replaced`: another document is open. `changed`: anything else, also when only the status changed. */
export type DocumentChange = 'replaced' | 'changed';

export type ChangeError = OperationError | { code: 'document-too-large' };
export type ChangeResult = { ok: true } | { ok: false; error: ChangeError };

/** What the user typed in a field, but what cannot be in the document. */
export interface RefusedText {
  field: string;
  text: string;
  error: ChangeError;
}

/** With the size of the file, because measuring takes long for a large document. */
interface Version {
  map: SkillsMap;
  size: number;
}

const maximumSteps = 50;
const sizeWarningFrom = limits.fileBytes * 0.9;

/** The document that the user works on, with its history and whether it is in a file. */
export class OpenDocument {
  #current = $state.raw<Version>();
  #revision = $state(0);
  #past = $state.raw<readonly Version[]>([]);
  #future = $state.raw<readonly Version[]>([]);
  /** The version that can be left without losing work. */
  #safeVersion = $state.raw<{ map: SkillsMap; status: 'new' | 'saved' }>();
  /** The field of the last step, as long as typing there continues that step. */
  #typingIn: string | undefined;
  #refusedText = $state.raw<RefusedText>();
  readonly #onChange: (change: DocumentChange) => void;

  /** @param onChange called after every change of the document or its status */
  constructor(onChange: (change: DocumentChange) => void) {
    this.#onChange = onChange;
  }

  get map(): SkillsMap | undefined {
    return this.#current?.map;
  }

  /** Another number after every change of the map, also by undo and redo. */
  get revision(): number {
    return this.#revision;
  }

  get status(): DocumentStatus | undefined {
    if (!this.#current) return undefined;
    const safe = this.#safeVersion;
    return safe && hasSameContent(this.#current.map, safe.map) ? safe.status : 'unsaved';
  }

  get hasUnsavedWork(): boolean {
    return this.status === 'unsaved';
  }

  get canUndo(): boolean {
    return this.#refusedText !== undefined || this.#past.length > 0;
  }

  /** Not while a text is refused: redo would change something else than what the user works on. */
  get canRedo(): boolean {
    return this.#refusedText === undefined && this.#future.length > 0;
  }

  /** Whether the document is almost too large to open again after saving. */
  get isNearSizeLimit(): boolean {
    return this.#current !== undefined && this.#current.size >= sizeWarningFrom;
  }

  /** Opens another document and forgets the history. Does not ask anything. */
  replace(map: SkillsMap, status: DocumentStatus): void {
    this.#current = { map, size: measureSkillsMap(map) };
    this.#revision += 1;
    this.#past = [];
    this.#future = [];
    this.#safeVersion = status === 'unsaved' ? undefined : { map, status };
    this.#typingIn = undefined;
    this.#refusedText = undefined;
    this.#onChange('replaced');
  }

  /**
   * Applies an operation from core. When it is refused, or changes nothing, all stays as it was.
   *
   * @param field a name for the text field in which the user types. Changes in the same field are one
   *   step, until `endTyping` or another change.
   * @throws when there is no document
   */
  change(operation: (map: SkillsMap) => OperationResult, field?: string): ChangeResult {
    const previous = this.#current;
    if (!previous) throw new Error('There is no document to change');
    const result = operation(previous.map);
    if (!result.ok) return result;
    if (hasSameContent(result.map, previous.map)) return { ok: true };

    const map = { ...result.map, updatedAt: getCurrentTime() };
    const size = measureSkillsMap(map);
    if (size > limits.fileBytes && size >= previous.size) {
      return { ok: false, error: { code: 'document-too-large' } };
    }

    this.#revision += 1;
    const isSameStep = field !== undefined && field === this.#typingIn;
    const start = isSameStep ? this.#past.at(-1) : undefined;
    if (start && hasSameContent(map, start.map)) {
      // The user typed the old text again, so there is nothing left to undo.
      this.#current = start;
      this.#past = this.#past.slice(0, -1);
      this.#typingIn = undefined;
    } else {
      this.#current = { map, size };
      if (!isSameStep) this.#past = [...this.#past, previous].slice(-maximumSteps);
      this.#typingIn = field;
    }
    this.#future = [];
    this.#refusedText = undefined;
    this.#onChange('changed');
    return { ok: true };
  }

  /**
   * Applies an operation with the text of a field, like `change`. A text that is refused stays
   * available for the field, so that nobody is stopped while typing. Undo then only takes back that
   * text, and so does `endTyping`.
   */
  changeText(
    operation: (map: SkillsMap) => OperationResult,
    field: string,
    text: string,
  ): ChangeResult {
    const result = this.change(operation, field);
    this.#refusedText = result.ok ? undefined : { field, text, error: result.error };
    return result;
  }

  /** Gives what is in this field instead of the text in the document. */
  findRefusedText(field: string): RefusedText | undefined {
    return this.#refusedText?.field === field ? this.#refusedText : undefined;
  }

  /**
   * Call this when the focus leaves a text field, and when the field disappears. Does nothing when
   * the user types in another field by now.
   */
  endTyping(field: string): void {
    if (field !== this.#typingIn && field !== this.#refusedText?.field) return;
    this.#dropRefusedText();
    this.#typingIn = undefined;
  }

  /**
   * Goes back to the last valid text. After erasing a name that is only its first letter, which
   * nobody meant as a name, so then it goes back to before the typing, without a step.
   */
  #dropRefusedText(): void {
    const refused = this.#refusedText;
    this.#refusedText = undefined;
    const start = this.#past.at(-1);
    if (refused?.error.code !== 'blank-name' || refused.field !== this.#typingIn || !start) return;
    this.#past = this.#past.slice(0, -1);
    this.#moveTo(start);
  }

  /** Takes back a refused text, or else the last step. */
  undo(): void {
    if (this.#refusedText) return this.#dropRefusedText();
    const target = this.#past.at(-1);
    if (!this.#current || !target) return;
    this.#future = [this.#current, ...this.#future];
    this.#past = this.#past.slice(0, -1);
    this.#moveTo(target);
  }

  redo(): void {
    if (!this.canRedo) return;
    const [target, ...future] = this.#future;
    if (!this.#current || !target) return;
    this.#past = [...this.#past, this.#current];
    this.#future = future;
    this.#moveTo(target);
  }

  #moveTo(version: Version): void {
    this.#current = version;
    this.#revision += 1;
    this.#typingIn = undefined;
    this.#onChange('changed');
  }

  /** @param version what was written, because the document can have changed in the meantime */
  markSaved(version: SkillsMap): void {
    this.#safeVersion = { map: version, status: 'saved' };
    this.#onChange('changed');
  }

  /** The file may not have its content any more. */
  markFileLost(): void {
    if (this.#safeVersion?.status !== 'saved') return;
    this.#safeVersion = undefined;
    this.#onChange('changed');
  }
}
