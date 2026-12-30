import type { z } from 'zod';
import { limits } from './limits';
import {
  assertNewId,
  checkFields,
  fail,
  findItem,
  type OperationResult,
  replaceItem,
  succeed,
  withoutItem,
  withoutRating,
} from './operation';
import { type Id, type Role, roleSchema, type SkillsMap } from './schema';
import { hasVisibleText } from './visible-text';

const roleFields = roleSchema.omit({ id: true, ratings: true });

export type RoleFields = z.infer<typeof roleFields>;

/** The current or the desired situation. */
export type RatingSide = keyof Role['ratings'];

/** One cell of the matrix. */
export interface RatingPlace {
  roleId: Id;
  skillId: Id;
  side: RatingSide;
}

/** Adds a role at the end, without ratings. */
export function addRole(
  map: SkillsMap,
  { id, ...input }: { id: Id; name: string } & Partial<RoleFields>,
): OperationResult {
  assertNewId(map, id);
  if (map.roles.length >= limits.roles) return fail('too-many');
  const checked = checkFields(roleFields, { description: '', ...input });
  if (!checked.ok) return checked;
  const role = { id, ...checked.fields, ratings: { current: {}, desired: {} } };
  return succeed({ ...map, roles: [...map.roles, role] });
}

/**
 * Changes the name, the description or both, and leaves the ratings as they are.
 *
 * @throws when the role does not exist
 */
export function updateRole(
  map: SkillsMap,
  roleId: Id,
  changes: Partial<RoleFields>,
): OperationResult {
  const role = findItem(map.roles, roleId, 'role');
  const checked = checkFields(roleFields, { ...role, ...changes });
  if (!checked.ok) return checked;
  return succeed({ ...map, roles: replaceItem(map.roles, { ...role, ...checked.fields }) });
}

/** What disappears together with a role. */
export interface RoleContent {
  /** Current and desired together. */
  ratings: number;
  /** Whether there is a description with something to see. */
  hasDescription: boolean;
}

/**
 * Counts what goes with a role in `removeRole`.
 *
 * @throws when the role does not exist
 */
export function countRoleContent(map: SkillsMap, roleId: Id): RoleContent {
  const { ratings, description } = findItem(map.roles, roleId, 'role');
  return {
    ratings: Object.keys(ratings.current).length + Object.keys(ratings.desired).length,
    hasDescription: hasVisibleText(description),
  };
}

/** Removes a role with its ratings. */
export function removeRole(map: SkillsMap, roleId: Id): OperationResult {
  findItem(map.roles, roleId, 'role');
  return succeed({ ...map, roles: withoutItem(map.roles, roleId) });
}

function changeRatings(
  map: SkillsMap,
  { roleId, skillId, side }: RatingPlace,
  change: (ratings: Record<Id, Id>) => Record<Id, Id>,
): OperationResult {
  const role = findItem(map.roles, roleId, 'role');
  findItem(map.skills, skillId, 'skill');
  const ratings = { ...role.ratings, [side]: change(role.ratings[side]) };
  return succeed({ ...map, roles: replaceItem(map.roles, { ...role, ratings }) });
}

/** Rates a skill for a role, or replaces the rating. Every level is possible, also the lowest. */
export function setRating(map: SkillsMap, place: RatingPlace, levelId: Id): OperationResult {
  findItem(map.levels, levelId, 'level');
  return changeRatings(map, place, (ratings) => ({ ...ratings, [place.skillId]: levelId }));
}

/** Makes a skill unrated for a role. That is not the same as the lowest level. */
export function clearRating(map: SkillsMap, place: RatingPlace): OperationResult {
  return changeRatings(map, place, (ratings) => withoutRating(ratings, place.skillId));
}
