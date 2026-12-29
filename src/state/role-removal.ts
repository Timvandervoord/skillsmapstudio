import { countRoleContent, removeRole } from '../core/role-operations';
import type { Id, Role, SkillsMap } from '../core/schema';
import { askFirst, changeDocument, type ConfirmedResult } from './ask-first';
import type { Conversation } from './conversation.svelte';
import type { OpenDocument } from './open-document.svelte';

/** Removes roles. Asks first when a description or ratings go with them. */
export class RoleRemoval {
  readonly #document: OpenDocument;
  readonly #conversation: Conversation;

  constructor(document: OpenDocument, conversation: Conversation) {
    this.#document = document;
    this.#conversation = conversation;
  }

  async removeRole(roleId: Id): Promise<ConfirmedResult> {
    const { map } = this.#document;
    const role = findRole(map, roleId);
    if (!map || !role) return 'kept';

    const remove = () =>
      findRole(this.#document.map, roleId)
        ? changeDocument(this.#document, (current) => removeRole(current, roleId))
        : 'kept';
    const content = countRoleContent(map, roleId);
    if (content.ratings === 0 && !content.hasDescription) return remove();
    const { name } = role;
    return askFirst(
      this.#conversation,
      (answer) => ({ code: 'remove-role', name, content, answer }),
      remove,
    );
  }
}

function findRole(map: SkillsMap | undefined, roleId: Id): Role | undefined {
  return map?.roles.find(({ id }) => id === roleId);
}
