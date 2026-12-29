import type { Skill } from '../core/schema';

/** Gives the position after moving one step, or nothing at the end of the list. */
export function findNewPosition(
  position: number,
  count: number,
  direction: 'up' | 'down',
): number | undefined {
  const next = direction === 'up' ? position - 1 : position + 1;
  return next >= 0 && next < count ? next : undefined;
}

/**
 * Finds where the user continues after removing a skill: the next one, or else the previous one.
 *
 * @param remaining the skills without the removed one
 * @param position where the removed skill was
 */
export function findSkillAfterRemoval(
  remaining: readonly Skill[],
  position: number,
): Skill | undefined {
  return remaining[position] ?? remaining.at(-1);
}
