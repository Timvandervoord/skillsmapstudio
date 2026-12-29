import { describe, expect, it } from 'vitest';
import { limits } from '../core/limits';
import { getRankShare, listSides, ratingViews } from './rating-view';

it('shows both sides, or only one of them', () => {
  expect(ratingViews.map((view) => [view, listSides(view)])).toEqual([
    ['both', ['current', 'desired']],
    ['current', ['current']],
    ['desired', ['desired']],
  ]);
});

const scales = Array.from(
  { length: limits.levels - limits.minimumLevels + 1 },
  (_, index) => limits.minimumLevels + index,
);

describe.each(scales)('the place of a rank on a scale of %i', (count) => {
  const shares = Array.from({ length: count }, (_, rank) => getRankShare(rank, count));

  it('goes from 0 for the lowest to 1 for the highest, in equal steps', () => {
    expect(shares.at(0)).toBe(0);
    expect(shares.at(-1)).toBe(1);
    for (const [rank, share] of shares.entries()) expect(share).toBeCloseTo(rank / (count - 1));
  });
});
