import { tick } from 'svelte';
import type { Skill } from '../core/schema';
import { findAfterRemoval } from '../state/skill-list';

/** Waits until the page shows the latest change, and focuses the first of these elements that exists. */
export async function focusFirst(...elementIds: string[]): Promise<void> {
  await tick();
  const target = elementIds.map((id) => document.getElementById(id)).find((element) => element);
  // Something always has to have the focus, or the keyboard starts at the top of the page again.
  (target ?? document.querySelector('main'))?.focus();
}

/**
 * Moves the focus from a skill that is gone to where the user continues.
 *
 * @param remaining the skills without that one
 * @param position where it was
 */
export function focusAfterSkill(remaining: readonly Skill[], position: number): Promise<void> {
  const next = findAfterRemoval(remaining, position);
  return focusFirst(...(next ? [`skill-${next.id}`] : []), 'new-skill');
}
