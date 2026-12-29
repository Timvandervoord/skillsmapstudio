import type { OperationResult } from '../core/operation';
import type { Id, LearningOutcome, Skill, SkillsMap } from '../core/schema';
import {
  countFilledRows,
  countSkillContent,
  removeOutcome,
  removeSkill,
} from '../core/skill-operations';
import { askFirst } from './ask-first';
import type { Conversation } from './conversation.svelte';
import type { OpenDocument } from './open-document.svelte';

/**
 * - `removed`: it is gone, and undo brings it back.
 * - `kept`: the user cancelled, or it was gone already.
 * - `busy`: another action runs, so the app could not ask. The user can try again after that.
 */
export type RemovalResult = 'removed' | 'kept' | 'busy';

/**
 * Removes skills and learning outcomes. Asks first when something goes with them.
 */
export class SkillRemoval {
  readonly #document: OpenDocument;
  readonly #conversation: Conversation;

  constructor(document: OpenDocument, conversation: Conversation) {
    this.#document = document;
    this.#conversation = conversation;
  }

  async removeSkill(skillId: Id): Promise<RemovalResult> {
    const { map } = this.#document;
    const skill = findSkill(map, skillId);
    if (!map || !skill) return 'kept';

    const remove = () =>
      findSkill(this.#document.map, skillId)
        ? this.#change((current) => removeSkill(current, skillId))
        : 'kept';
    const content = countSkillContent(map, skillId);
    if (content.outcomes + content.ratings === 0 && !content.hasDescription) return remove();
    const { name } = skill;
    return askFirst(
      this.#conversation,
      (answer) => ({ code: 'remove-skill', name, content, answer }),
      remove,
    );
  }

  async removeOutcome(outcomeId: Id): Promise<RemovalResult> {
    const { map } = this.#document;
    const outcome = findOutcome(map, outcomeId);
    if (!map || !outcome) return 'kept';

    const remove = () =>
      findOutcome(this.#document.map, outcomeId)
        ? this.#change((current) => removeOutcome(current, outcomeId))
        : 'kept';
    const filledRows = countFilledRows(map, outcomeId);
    if (filledRows === 0) return remove();
    const { title } = outcome;
    return askFirst(
      this.#conversation,
      (answer) => ({ code: 'remove-outcome', title, filledRows, answer }),
      remove,
    );
  }

  #change(operation: (map: SkillsMap) => OperationResult): RemovalResult {
    return this.#document.change(operation).ok ? 'removed' : 'kept';
  }
}

function findSkill(map: SkillsMap | undefined, skillId: Id): Skill | undefined {
  return map?.skills.find(({ id }) => id === skillId);
}

function findOutcome(map: SkillsMap | undefined, outcomeId: Id): LearningOutcome | undefined {
  return map?.skills.flatMap(({ outcomes }) => outcomes).find(({ id }) => id === outcomeId);
}
