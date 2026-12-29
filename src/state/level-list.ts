import type { RankedLevel } from '../core/ranking';
import type { Id, Level, SkillsMap } from '../core/schema';

/** Where a new level can come, and the levels that are then around it, with the rank they have now. */
export interface NewPlace {
  /** The rank that the new level gets. */
  rank: number;
  above: RankedLevel | undefined;
  below: RankedLevel | undefined;
}

/** Lists the levels the way the app shows them. */
export function listFromHigh(levels: readonly Level[]): RankedLevel[] {
  return levels.map((level, rank) => ({ level, rank })).reverse();
}

/** Gives the rank after moving one step, where up is higher, or nothing at the end of the scale. */
export function findNewRank(
  rank: number,
  count: number,
  direction: 'up' | 'down',
): number | undefined {
  const next = direction === 'up' ? rank + 1 : rank - 1;
  return next >= 0 && next < count ? next : undefined;
}

/** Lists every place for a new level, from high to low. */
export function listNewPlaces(levels: readonly Level[]): NewPlace[] {
  return Array.from({ length: levels.length + 1 }, (_, position) =>
    createPlace(levels, levels.length - position),
  );
}

/**
 * Finds the place directly below a level, or the one at the top when there is no such level (any more).
 *
 * @param aboveId identifies the place, because its rank changes along with the levels
 */
export function findNewPlace(levels: readonly Level[], aboveId: Id | undefined): NewPlace {
  const rank = levels.findIndex(({ id }) => id === aboveId);
  return createPlace(levels, rank === -1 ? levels.length : rank);
}

function createPlace(levels: readonly Level[], rank: number): NewPlace {
  const getRanked = (index: number) => {
    const level = levels[index];
    return level && { level, rank: index };
  };
  // The new level takes the rank of the one above it, which goes up.
  return { rank, above: getRanked(rank), below: getRanked(rank - 1) };
}

/** Tells whether the mapping has a rating, so that adding a level can change a gap. */
export function hasRatings({ roles }: SkillsMap): boolean {
  return roles.some(
    ({ ratings: { current, desired } }) => Object.keys({ ...current, ...desired }).length > 0,
  );
}
