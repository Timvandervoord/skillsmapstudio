import { expect, it } from 'vitest';
import { translations } from '../i18n/index';
import { describeRoleChange } from './describe-role-change';

it.each([
  ['nl', 'added', '“<b>Baker</b>” is toegevoegd. Aantal rollen: 3.'],
  ['nl', 'removed', '“<b>Baker</b>” is verwijderd. Aantal rollen: 3.'],
  ['en', 'added', '“<b>Baker</b>” was added. Number of roles: 3.'],
  ['en', 'removed', '“<b>Baker</b>” was removed. Number of roles: 3.'],
] as const)('tells in %s that a role was %s', (language, code, text) => {
  const change = { code, name: '<b>Baker</b>', count: 3 };
  expect(describeRoleChange(change, translations[language].roleList)).toBe(text);
});
