import { expect, it } from 'vitest';
import { bakery } from './fixtures/bakery';
import { updateMapping } from './mapping-operations';

it('changes only the given fields', () => {
  expect(updateMapping(bakery, { title: '' })).toEqual({ ok: true, map: { ...bakery, title: '' } });
  expect(updateMapping(bakery, { title: 'Shop', description: 'New' })).toEqual({
    ok: true,
    map: { ...bakery, title: 'Shop', description: 'New' },
  });
});

it('refuses a text that is too long, and names the field', () => {
  expect(updateMapping(bakery, { title: 'x'.repeat(201) })).toEqual({
    ok: false,
    error: { code: 'text-too-long', field: 'title' },
  });
  expect(updateMapping(bakery, { title: 'New', description: 'x'.repeat(5001) })).toEqual({
    ok: false,
    error: { code: 'text-too-long', field: 'description' },
  });
});

it('ignores everything that is not a text of the mapping', () => {
  const changes = { title: 'New', id: 'other', skills: [], updatedAt: '' };
  expect(updateMapping(bakery, changes)).toEqual({ ok: true, map: { ...bakery, title: 'New' } });
});
