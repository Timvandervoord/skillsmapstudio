import { expect, it } from 'vitest';
import { bakery, ids, open } from '../core/fixtures/bakery';
import { updateMapping } from '../core/mapping-operations';
import { clearRating, setRating } from '../core/role-operations';
import { moveSkill } from '../core/skill-operations';
import { hasSameContent } from './document-comparison';

it('ignores the time of the last change, and which objects are used', () => {
  const other = { ...structuredClone(bakery), updatedAt: '2026-04-01T09:00:00.000Z' };
  expect(hasSameContent(bakery, other)).toBe(true);
});

it('ignores the order in which ratings were given', () => {
  const place = { roleId: ids.baker, skillId: ids.baking, side: 'current' } as const;
  const again = setRating(open(clearRating(bakery, place)), place, ids.some);
  expect(hasSameContent(bakery, open(again))).toBe(true);
});

it.each([
  ['a text', updateMapping(bakery, { description: '' })],
  ['the order', moveSkill(bakery, ids.baking, 1)],
  [
    'a rating that is gone',
    clearRating(bakery, { roleId: ids.baker, skillId: ids.baking, side: 'current' }),
  ],
  [
    'a rating that is new',
    setRating(bakery, { roleId: ids.seller, skillId: ids.baking, side: 'current' }, ids.none),
  ],
])('sees a difference in %s', (_, result) => {
  expect(hasSameContent(bakery, open(result))).toBe(false);
  expect(hasSameContent(open(result), bakery)).toBe(false);
});
