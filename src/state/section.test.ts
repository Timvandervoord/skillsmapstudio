import { expect, it } from 'vitest';
import { findSection, sections } from './section';

it.each(sections)('finds %s in the address', (section) => {
  expect(findSection(`#${section}`)).toBe(section);
});

it.each(['', '#', '#unknown', '#Mapping', '#mapping/1', '#constructor', '#%E0%A4%A'])(
  'falls back to the skills for %j',
  (hash) => {
    expect(findSection(hash)).toBe('skills');
  },
);
