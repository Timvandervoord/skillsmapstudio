import type { OperationResult } from '../core/operation';
import type { SkillsMap } from '../core/schema';
import type { Conversation, Question } from './conversation.svelte';
import type { ChangeResult, OpenDocument } from './open-document.svelte';

/**
 * - `changed`: it happened, and undo takes it back in one step.
 * - `kept`: the user cancelled, or there was nothing to change (any more).
 * - `busy`: another action runs, so the app could not ask. The user can try again after that.
 * - otherwise why the change was refused.
 */
export type ConfirmedResult = 'changed' | 'kept' | 'busy' | Extract<ChangeResult, { ok: false }>;

export function changeDocument(
  document: OpenDocument,
  operation: (map: SkillsMap) => OperationResult,
): ConfirmedResult {
  const result = document.change(operation);
  return result.ok ? 'changed' : result;
}

/**
 * Asks the user before a change, unless another action runs.
 *
 * The question has the numbers of the moment it was asked. That is enough, because the window with
 * the question blocks the rest of the app, including the shortcuts, so that nothing changes behind it.
 *
 * @param proceed makes the change, after looking again whether what it is about still exists
 */
export async function askFirst<Choice, Result>(
  conversation: Conversation,
  createQuestion: (answer: (choice: Choice | 'cancel') => void) => Question,
  proceed: (choice: Choice) => Result,
): Promise<Result | 'kept' | 'busy'> {
  if (conversation.isBusy) return 'busy';
  let result: Result | 'kept' = 'kept';
  await conversation.run(async () => {
    const choice = await conversation.ask(createQuestion);
    if (choice !== 'cancel') result = proceed(choice);
  });
  return result;
}
