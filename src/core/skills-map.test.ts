import { describe, expect, it } from 'vitest';
import type { SkillsMap } from './schema';
import { createId, createSkillsMap, getRank } from './skills-map';

const now = '2026-03-01T09:00:00.000Z';

function createExample(): SkillsMap {
  return createSkillsMap({
    id: 'map',
    now,
    levels: [
      { id: 'low', name: 'Low' },
      { id: 'high', name: 'High', taskDescription: 'Prunes', personDescription: 'Gardener' },
    ],
  });
}

describe('createId', () => {
  it('gives a new UUID v4 each time', () => {
    const ids = [createId(), createId()];
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });
});

describe('createSkillsMap', () => {
  it('contains only what it was given', () => {
    expect(createExample()).toEqual({
      format: 'skills-map',
      formatVersion: { major: 1, minor: 0 },
      id: 'map',
      title: '',
      description: '',
      createdAt: now,
      updatedAt: now,
      levels: [
        { id: 'low', name: 'Low', taskDescription: '', personDescription: '' },
        { id: 'high', name: 'High', taskDescription: 'Prunes', personDescription: 'Gardener' },
      ],
      skills: [],
      roles: [],
    });
  });

  it('shares nothing between two mappings', () => {
    expect(createExample().formatVersion).not.toBe(createExample().formatVersion);
  });
});

describe('getRank', () => {
  it('is the position of the level, from 0', () => {
    expect(getRank(createExample(), 'low')).toBe(0);
    expect(getRank(createExample(), 'high')).toBe(1);
  });

  it('refuses a level that does not exist', () => {
    expect(() => getRank(createExample(), 'other')).toThrow('level');
  });
});
