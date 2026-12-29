import { expect, it } from 'vitest';
import { bakery, ids } from '../core/fixtures/bakery';
import { findNewPosition, findSkillAfterRemoval } from './skill-list';

it.each([
  [0, 3, 'up', undefined],
  [0, 3, 'down', 1],
  [1, 3, 'up', 0],
  [1, 3, 'down', 2],
  [2, 3, 'up', 1],
  [2, 3, 'down', undefined],
  [0, 1, 'up', undefined],
  [0, 1, 'down', undefined],
] as const)('moves position %i of %i %s to %s', (position, count, direction, expected) => {
  expect(findNewPosition(position, count, direction)).toBe(expected);
});

it.each([
  ['the first', 0, ids.selling],
  ['a middle one', 1, ids.cleaning],
  ['the last', 2, ids.selling],
])('continues after removing %s with the next skill, or else the previous', (_, position, id) => {
  const remaining = bakery.skills.toSpliced(position, 1);
  expect(findSkillAfterRemoval(remaining, position)?.id).toBe(id);
});

it('has no skill to continue with after removing the only one', () => {
  expect(findSkillAfterRemoval([], 0)).toBeUndefined();
});
