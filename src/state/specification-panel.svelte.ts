import type { Id, Skill } from '../core/schema';
import type { DocumentChange, OpenDocument } from './open-document.svelte';

/** Which skill is open in the panel with the specification, and whether the user edits it. */
export class SpecificationPanel {
  #skillId = $state<Id>();
  #isEditing = $state(false);
  #opening = $state.raw({});
  readonly #document: OpenDocument;

  constructor(document: OpenDocument) {
    this.#document = document;
  }

  /** The open skill as it is now, or nothing when the panel is closed. */
  get skill(): Skill | undefined {
    return this.#document.map?.skills.find(({ id }) => id === this.#skillId);
  }

  get isEditing(): boolean {
    return this.#isEditing;
  }

  /** Another object every time that a skill opens, also when it was open already. */
  get opening(): object {
    return this.#opening;
  }

  /**
   * Opens a skill to edit, also when another one is open or when this one was open to read.
   *
   * @throws when the skill does not exist
   */
  open(skillId: Id): void {
    if (!this.#document.map?.skills.some(({ id }) => id === skillId)) {
      throw new Error('The mapping does not have this skill');
    }
    this.#skillId = skillId;
    this.#opening = {};
    this.#isEditing = true;
  }

  /** Does nothing when the panel is closed. */
  startEditing(): void {
    this.#isEditing = this.skill !== undefined;
  }

  stopEditing(): void {
    this.#isEditing = false;
  }

  close(): void {
    this.#skillId = undefined;
    this.#isEditing = false;
  }

  /**
   * Call this after every change of the document. Only deriving that the skill is gone is not enough:
   * the panel would open again when the skill comes back with undo or redo.
   */
  follow(change: DocumentChange): void {
    if (change === 'replaced' || !this.skill) this.close();
  }
}
