import { expect, it } from 'vitest';
import { bakery } from '../core/fixtures/bakery';
import { findSection, hasContentFor, sections } from './section';

it.each(sections)('finds %s in the address', (section) => {
  expect(findSection(`#${section}`)).toBe(section);
});

it.each(['', '#', '#unknown', '#Mapping', '#mapping/1', '#constructor', '#%E0%A4%A'])(
  'falls back to the skills for %j',
  (hash) => {
    expect(findSection(hash)).toBe('skills');
  },
);

it.each([
  ['nothing but levels', { skills: [], roles: [] }, ['levels']],
  ['only skills', { roles: [] }, ['skills', 'mapping', 'levels']],
  ['only roles', { skills: [], roles: withoutRatings() }, ['mapping', 'profile', 'levels']],
  ['no ratings', { roles: withoutRatings() }, ['skills', 'mapping', 'profile', 'levels']],
  ['everything', {}, ['skills', 'mapping', 'profile', 'gaps', 'levels']],
])('finds the sections that have content in a mapping with %s', (_, changes, expected) => {
  const map = { ...bakery, ...changes };
  expect(sections.filter((section) => hasContentFor(section, map))).toEqual(expected);
});

function withoutRatings() {
  return bakery.roles.map((role) => ({ ...role, ratings: { current: {}, desired: {} } }));
}
