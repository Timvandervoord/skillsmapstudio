import type { Texts } from '../i18n/en';
import type { Session } from '../state/session.svelte';
import type { Refusal } from './describe-refusal';

/** A change in the specification, with how many there are now. */
export interface SpecificationChange {
  code: keyof Texts['specification']['changes'];
  count: number;
}

/**
 * What a part of the app tells about the latest action there: what changed, or why something did not
 * happen. A place is the name of a field, a button or an item. Everything disappears with the next
 * change of the document, whatever makes it.
 */
export class Feedback<Change> {
  readonly #session: Session;
  #latest = $state.raw<{
    /** When it happened, to recognise that something else happened after it. */
    revision: number;
    change?: Change;
    refused?: { place: string; reason: Refusal };
    /** The action that has to end first. */
    action?: object | undefined;
  }>();

  constructor(session: Session) {
    this.#session = session;
  }

  get change(): Change | undefined {
    return this.#findLatest()?.change;
  }

  /** Call this after the change of the document. */
  tell(change: Change): void {
    this.#latest = { revision: this.#session.document.revision, change };
  }

  refuse(place: string, reason: Refusal): void {
    const { document, conversation } = this.#session;
    this.#latest = {
      revision: document.revision,
      refused: { place, reason },
      action: conversation.currentAction,
    };
  }

  findRefusal(place: string): Refusal | undefined {
    const latest = this.#findLatest();
    if (latest?.refused?.place !== place) return undefined;
    const { reason } = latest.refused;
    const { currentAction } = this.#session.conversation;
    const isOver = currentAction === undefined || currentAction !== latest.action;
    return reason.code === 'busy' && isOver ? undefined : reason;
  }

  clear(): void {
    this.#latest = undefined;
  }

  #findLatest() {
    const latest = this.#latest;
    return latest?.revision === this.#session.document.revision ? latest : undefined;
  }
}
