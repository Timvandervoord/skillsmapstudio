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
  ['nothing but levels', { skills: [], roles: [] }, []],
  ['only skills', { roles: [] }, []],
  ['no ratings', { roles: withoutRatings() }, ['profile']],
  ['everything', {}, ['profile', 'gaps']],
])('finds what the app cannot show yet of a mapping with %s', (_, changes, expected) => {
  const map = { ...bakery, ...changes };
  const later = ['profile', 'gaps'] as const;
  expect(later.filter((section) => hasContentFor(section, map))).toEqual(expected);
});

function withoutRatings() {
  return bakery.roles.map((role) => ({ ...role, ratings: { current: {}, desired: {} } }));
}
