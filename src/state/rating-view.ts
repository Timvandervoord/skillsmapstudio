import type { RatingSide } from '../core/role-operations';

/** What the matrix shows. This is a choice of the moment, and never part of the document. */
export const ratingViews = ['both', 'current', 'desired'] as const;

export type RatingView = (typeof ratingViews)[number];

const sidesByView: Record<RatingView, readonly RatingSide[]> = {
  both: ['current', 'desired'],
  current: ['current'],
  desired: ['desired'],
};

/** Lists the columns that every role has in this view. */
export function listSides(view: RatingView): readonly RatingSide[] {
  return sidesByView[view];
}

/** Gives the place of a rank on the scale, from 0 for the lowest level to 1 for the highest. */
export function getRankShare(rank: number, levelCount: number): number {
  return rank / (levelCount - 1);
}
