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

export type ChangeError = OperationError | { code: 'document-too-large' };
export type ChangeResult = { ok: true } | { ok: false; error: ChangeError };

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
  #past = $state.raw<readonly Version[]>([]);
  #future = $state.raw<readonly Version[]>([]);
  /** The version that can be left without losing work. */
  #safeVersion = $state.raw<{ map: SkillsMap; status: 'new' | 'saved' }>();
  /** The field of the last step, as long as typing there continues that step. */
  #typingIn: string | undefined;
  readonly #onChange: () => void;

  /** @param onChange called after every change of the document or its status */
  constructor(onChange: () => void) {
    this.#onChange = onChange;
  }

  get map(): SkillsMap | undefined {
    return this.#current?.map;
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
    return this.#past.length > 0;
  }

  get canRedo(): boolean {
    return this.#future.length > 0;
  }

  /** Whether the document is almost too large to open again after saving. */
  get isNearSizeLimit(): boolean {
    return this.#current !== undefined && this.#current.size >= sizeWarningFrom;
  }

  /** Opens another document and forgets the history. Does not ask anything. */
  replace(map: SkillsMap, status: DocumentStatus): void {
    this.#current = { map, size: measureSkillsMap(map) };
    this.#past = [];
    this.#future = [];
    this.#safeVersion = status === 'unsaved' ? undefined : { map, status };
    this.#typingIn = undefined;
    this.#onChange();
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
    this.#onChange();
    return { ok: true };
  }

  /** Call this when the focus leaves a text field. */
  endTyping(): void {
    this.#typingIn = undefined;
  }

  undo(): void {
    const target = this.#past.at(-1);
    if (!this.#current || !target) return;
    this.#future = [this.#current, ...this.#future];
    this.#past = this.#past.slice(0, -1);
    this.#moveTo(target);
  }

  redo(): void {
    const [target, ...future] = this.#future;
    if (!this.#current || !target) return;
    this.#past = [...this.#past, this.#current];
    this.#future = future;
    this.#moveTo(target);
  }

  #moveTo(version: Version): void {
    this.#current = version;
    this.#typingIn = undefined;
    this.#onChange();
  }

  /** @param version what was written, because the document can have changed in the meantime */
  markSaved(version: SkillsMap): void {
    this.#safeVersion = { map: version, status: 'saved' };
    this.#onChange();
  }

  /** The file may not have its content any more. */
  markFileLost(): void {
    if (this.#safeVersion?.status !== 'saved') return;
    this.#safeVersion = undefined;
    this.#onChange();
  }
}
