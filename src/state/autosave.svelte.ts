import type {
  AutosavedDocument,
  AutosaveErrorCode,
  AutosaveStore,
} from '../platform/autosave-store';

/**
 * Why this page never saves automatically.
 * - `other-tab`: another tab does that.
 * - `no-tab-lock`: the browser cannot tell whether there is another tab.
 * - `off-until-reload`: there can still be a document that this page could not open. Loading the page
 *   again tries it again.
 */
export type AutosaveRefusal = 'other-tab' | 'no-tab-lock' | 'off-until-reload';

/**
 * Why the browser does not keep the document. `full` and `unavailable` are about the last attempt,
 * and disappear when saving succeeds.
 */
export type AutosaveProblem = AutosaveRefusal | AutosaveErrorCode;

/** In milliseconds. */
const delay = 500;

/** Keeps the document in the browser, shortly after every change. */
export class Autosave {
  #problem = $state<AutosaveProblem>();
  #isOn = false;
  /** Whether there can be a change that is not stored and not on its way. */
  #isPending = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #lastStarted = 0;
  #lastAnswered = 0;
  readonly #store: AutosaveStore;
  readonly #read: () => AutosavedDocument | undefined;

  /** @param read gives the newest version */
  constructor(store: AutosaveStore, read: () => AutosavedDocument | undefined) {
    this.#store = store;
    this.#read = read;
  }

  get problem(): AutosaveProblem | undefined {
    return this.#problem;
  }

  /** From now on, changes replace what the browser kept. Before this, nothing is written. */
  start(): void {
    this.#isOn = true;
  }

  /** Stays off, and shows why. */
  refuse(problem: AutosaveRefusal): void {
    this.#problem = problem;
  }

  /** Saves when no other change follows for a moment. */
  schedule(): void {
    if (!this.#isOn) return;
    this.#isPending = true;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.flush(), delay);
  }

  /**
   * Saves now if something changed. Reaches the storage before it returns, because the page can be
   * closing.
   */
  async flush(): Promise<void> {
    clearTimeout(this.#timer);
    const document = this.#isPending ? this.#read() : undefined;
    this.#isPending = false;
    if (!document) return;

    const turn = ++this.#lastStarted;
    const result = await this.#store.save(document);
    if (turn < this.#lastAnswered) return;
    this.#lastAnswered = turn;
    this.#problem = result.ok ? undefined : result.error;
    // Without a timer: the next change or the closing of the page tries again.
    if (!result.ok) this.#isPending = true;
  }
}
