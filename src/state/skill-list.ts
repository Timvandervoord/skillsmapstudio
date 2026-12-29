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
 * Finds where the user continues after removing something from a list: the next one, or else the
 * previous one.
 *
 * @param remaining the list without what was removed
 * @param position where that was
 */
export function findAfterRemoval<Item>(
  remaining: readonly Item[],
  position: number,
): Item | undefined {
  return remaining[position] ?? remaining.at(-1);
}
