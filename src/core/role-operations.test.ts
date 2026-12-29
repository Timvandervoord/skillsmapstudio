import { describe, expect, it } from 'vitest';
import { bakery, ids, open, testId } from './fixtures/bakery';
import {
  addRole,
  clearRating,
  countRoleContent,
  removeRole,
  setRating,
  updateRole,
} from './role-operations';

const [baker, seller] = bakery.roles;

describe('roles', () => {
  it('are added at the end, without ratings', () => {
    expect(open(addRole(bakery, { id: ids.unused, name: 'Driver' }))).toEqual({
      ...bakery,
      roles: [
        baker,
        seller,
        {
          id: ids.unused,
          name: 'Driver',
          description: '',
          ratings: { current: {}, desired: {} },
        },
      ],
    });
  });

  it('change only in the given fields', () => {
    expect(open(updateRole(bakery, ids.seller, { name: 'Clerk' }))).toEqual({
      ...bakery,
      roles: [baker, { ...seller, name: 'Clerk' }],
    });
    const whole = { id: ids.unused, name: 'A', description: 'B', ratings: {} };
    expect(open(updateRole(bakery, ids.seller, whole)).roles[1]).toEqual({
      ...seller,
      name: 'A',
      description: 'B',
    });
  });

  it('need a name and have limits', () => {
    const blank = { ok: false, error: { code: 'blank-name', field: 'name' } };
    expect(addRole(bakery, { id: ids.unused, name: '' })).toEqual(blank);
    expect(updateRole(bakery, ids.baker, { name: '\t' })).toEqual(blank);
    expect(updateRole(bakery, ids.baker, { description: 'x'.repeat(5001) })).toEqual({
      ok: false,
      error: { code: 'text-too-long', field: 'description' },
    });
    let map = bakery;
    for (let number = 1000; map.roles.length < 100; number++) {
      map = open(addRole(map, { id: testId(number), name: 'Role' }));
    }
    expect(addRole(map, { id: ids.unused, name: 'One more' })).toEqual({
      ok: false,
      error: { code: 'too-many' },
    });
  });

  it('can be removed', () => {
    expect(open(removeRole(bakery, ids.baker))).toEqual({ ...bakery, roles: [seller] });
  });
});

describe('countRoleContent', () => {
  it('counts current and desired ratings together', () => {
    expect(countRoleContent(bakery, ids.baker)).toEqual({ ratings: 4, hasDescription: false });
    expect(countRoleContent(bakery, ids.seller)).toEqual({ ratings: 1, hasDescription: true });
  });

  it('counts nothing for a role without content', () => {
    const map = open(addRole(bakery, { id: ids.unused, name: 'Driver', description: ' \u200b' }));
    expect(countRoleContent(map, ids.unused)).toEqual({ ratings: 0, hasDescription: false });
  });
});

describe('ratings', () => {
  it('are set on one side of one role', () => {
    const place = { roleId: ids.seller, skillId: ids.baking, side: 'desired' } as const;
    expect(open(setRating(bakery, place, ids.none))).toEqual({
      ...bakery,
      roles: [
        baker,
        {
          ...seller,
          ratings: { current: { [ids.selling]: ids.some }, desired: { [ids.baking]: ids.none } },
        },
      ],
    });
  });

  it('replace an earlier rating', () => {
    const place = { roleId: ids.baker, skillId: ids.baking, side: 'current' } as const;
    expect(open(setRating(bakery, place, ids.all)).roles[0]?.ratings).toEqual({
      ...baker?.ratings,
      current: { [ids.baking]: ids.all, [ids.selling]: ids.none },
    });
  });

  it('are absent after clearing', () => {
    const place = { roleId: ids.baker, skillId: ids.baking, side: 'current' } as const;
    const map = open(clearRating(bakery, place));
    expect(Object.entries(map.roles[0]?.ratings.current ?? {})).toEqual([[ids.selling, ids.none]]);
    expect(map.roles[0]?.ratings.desired).toEqual(baker?.ratings.desired);
    expect(map.roles[1]).toEqual(seller);
    expect(open(clearRating(map, place))).toEqual(map);
  });
});

it('throws for an id that does not exist, is taken, or is not a UUID', () => {
  const missing = 'The mapping does not have this';
  const id = ids.unused;
  expect(() => updateRole(bakery, id, {})).toThrow(missing);
  expect(() => removeRole(bakery, id)).toThrow(missing);
  expect(() => countRoleContent(bakery, id)).toThrow(missing);
  const place = { roleId: ids.baker, skillId: ids.baking, side: 'current' } as const;
  expect(() => setRating(bakery, place, id)).toThrow(missing);
  for (const wrong of [
    { ...place, roleId: id },
    { ...place, skillId: id },
    { ...place, skillId: '__proto__' },
  ]) {
    expect(() => setRating(bakery, wrong, ids.some)).toThrow(missing);
    expect(() => clearRating(bakery, wrong)).toThrow(missing);
  }
  expect(() => addRole(bakery, { id: ids.baking, name: 'New' })).toThrow('taken');
  expect(() => addRole(bakery, { id: 'new', name: 'New' })).toThrow('UUID');
});
