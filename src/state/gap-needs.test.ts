import { expect, it } from 'vitest';
import { bakery } from '../core/fixtures/bakery';
import { listGapNeeds } from './gap-needs';

const unrated = bakery.roles.map((role) => ({ ...role, ratings: { current: {}, desired: {} } }));

it.each([
  ['everything', {}, []],
  ['no skills', { skills: [], roles: unrated }, ['skills']],
  ['no roles', { roles: [] }, ['roles']],
  ['neither skills nor roles', { skills: [], roles: [] }, ['skills', 'roles']],
  ['no ratings', { roles: unrated }, ['ratings']],
])('finds what is needed to compare in a mapping with %s', (_, changes, needs) => {
  expect(listGapNeeds({ ...bakery, ...changes })).toEqual(needs);
});
