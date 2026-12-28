import { expect, it } from 'vitest';
import { migrateDocument, type Migration } from './migrations';

const migrations: Migration[] = [
  // Not in order on purpose: the versions decide.
  {
    from: { major: 2, minor: 1 },
    to: { major: 3, minor: 0 },
    migrate: ({ name, ...rest }) => ({ ...rest, title: name }),
  },
  {
    from: { major: 2, minor: 0 },
    to: { major: 2, minor: 1 },
    migrate: (document) => ({ ...document, name: `${String(document.name)}!` }),
  },
];
const target = { major: 3, minor: 0 };

it('takes every step from an old version to the target', () => {
  const document = Object.freeze({ formatVersion: { major: 2, minor: 0 }, name: 'Garden' });
  expect(migrateDocument(document, { major: 2, minor: 0 }, target, migrations)).toEqual({
    formatVersion: target,
    title: 'Garden!',
  });
});

it('starts halfway when the document is newer', () => {
  const document = { formatVersion: { major: 2, minor: 1 }, name: 'Garden' };
  expect(migrateDocument(document, { major: 2, minor: 1 }, target, migrations)).toEqual({
    formatVersion: target,
    title: 'Garden',
  });
});

it.each([
  { major: 3, minor: 0 },
  { major: 3, minor: 4 },
])('leaves a document of version $major.$minor alone', (version) => {
  const document = { formatVersion: version };
  expect(migrateDocument(document, version, target, migrations)).toBe(document);
});

it.each([
  { major: 1, minor: 9 },
  { major: 2, minor: 2 },
])('gives nothing when no step starts at version $major.$minor', (version) => {
  expect(migrateDocument({}, version, target, migrations)).toBeUndefined();
});
