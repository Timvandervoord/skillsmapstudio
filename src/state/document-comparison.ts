import type { SkillsMap } from '../core/schema';

/**
 * Tells whether two versions are the same apart from the time of the last change. Fast for versions
 * of the same document, because they share the parts that are the same.
 */
export function hasSameContent(map: SkillsMap, other: SkillsMap): boolean {
  return isSame({ ...map, updatedAt: '' }, { ...other, updatedAt: '' });
}

function isSame(value: unknown, other: unknown): boolean {
  if (value === other) return true;
  if (!isObject(value) || !isObject(other)) return false;
  const keys = Object.keys(value);
  return (
    keys.length === Object.keys(other).length && keys.every((key) => isSame(value[key], other[key]))
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
