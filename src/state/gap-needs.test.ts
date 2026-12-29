import { expect, it } from 'vitest';
import { bakery } from '../core/fixtures/bakery';
import { listGapNeeds, listProfileNeeds } from './gap-needs';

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

it.each([
  ['everything', {}, []],
  ['no skills', { skills: [], roles: unrated }, ['skills']],
  ['no roles', { roles: [] }, ['roles']],
  ['neither skills nor roles', { skills: [], roles: [] }, ['skills', 'roles']],
  // The profile then still shows every skill.
  ['no ratings', { roles: unrated }, []],
])('finds what a profile needs in a mapping with %s', (_, changes, needs) => {
  expect(listProfileNeeds({ ...bakery, ...changes })).toEqual(needs);
});
