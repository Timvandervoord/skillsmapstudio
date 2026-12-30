import type { z } from 'zod';
import { limits } from './limits';
import {
  assertNewId,
  checkFields,
  fail,
  findItem,
  insertItem,
  type OperationResult,
  replaceItem,
  succeed,
  withoutItem,
} from './operation';
import { type Id, type Level, levelSchema, type SkillsMap } from './schema';

const levelFields = levelSchema.omit({ id: true });

export type LevelFields = z.infer<typeof levelFields>;

/** How many ratings, current and desired together, and learning outcomes something is about. */
export interface UseCount {
  ratings: number;
  outcomes: number;
}

function countUse(map: SkillsMap, levelIds: ReadonlySet<Id>): UseCount {
  const ratings = map.roles.flatMap((role) => [
    ...Object.values(role.ratings.current),
    ...Object.values(role.ratings.desired),
  ]);
  const outcomes = map.skills.flatMap((skill) => skill.outcomes);
  return {
    ratings: ratings.filter((levelId) => levelIds.has(levelId)).length,
    outcomes: outcomes.filter(({ levelId }) => levelId !== null && levelIds.has(levelId)).length,
  };
}

/** Counts what needs a replacement when this level is removed. */
export function countLevelUse(map: SkillsMap, levelId: Id): UseCount {
  findItem(map.levels, levelId, 'level');
  return countUse(map, new Set([levelId]));
}

/**
 * Adds a level that nothing uses yet.
 *
 * @param rank the rank of the new level, from 0 to the current number of levels
 */
export function addLevel(
  map: SkillsMap,
  { id, ...input }: { id: Id; name: string } & Partial<LevelFields>,
  rank: number,
): OperationResult {
  assertNewId(map, id);
  if (map.levels.length >= limits.levels) return fail('too-many');
  const checked = checkFields(levelFields, {
    taskDescription: '',
    personDescription: '',
    ...input,
  });
  if (!checked.ok) return checked;
  return succeed({ ...map, levels: insertItem(map.levels, { id, ...checked.fields }, rank) });
}

/**
 * Changes the name, the descriptions or both. The place of the level stays the same, so no rating or
 * learning outcome changes.
 *
 * @throws when the level does not exist
 */
export function updateLevel(
  map: SkillsMap,
  levelId: Id,
  changes: Partial<LevelFields>,
): OperationResult {
  const level = findItem(map.levels, levelId, 'level');
  const checked = checkFields(levelFields, { ...level, ...changes });
  if (!checked.ok) return checked;
  return succeed({ ...map, levels: replaceItem(map.levels, { ...level, ...checked.fields }) });
}

function reorderLevels(map: SkillsMap, levelId: Id, rank: number): Level[] {
  const level = findItem(map.levels, levelId, 'level');
  return insertItem(withoutItem(map.levels, levelId), level, rank);
}

/**
 * Moves a level. Ratings and learning outcomes keep their level, and so can get another rank.
 *
 * @param rank the rank after moving
 */
export function moveLevel(map: SkillsMap, levelId: Id, rank: number): OperationResult {
  return succeed({ ...map, levels: reorderLevels(map, levelId, rank) });
}

/** Counts what gets another rank by `moveLevel`, also on the levels that make room. */
export function countRankChanges(map: SkillsMap, levelId: Id, rank: number): UseCount {
  const moved = reorderLevels(map, levelId, rank).filter(
    ({ id }, index) => id !== map.levels[index]?.id,
  );
  return countUse(map, new Set(moved.map(({ id }) => id)));
}

/**
 * Removes a level. When something uses it, this needs a replacement: all its ratings and learning
 * outcomes go there. The replacement can be the lowest level that remains.
 */
export function removeLevel(map: SkillsMap, levelId: Id, replacementId?: Id): OperationResult {
  const use = countLevelUse(map, levelId);
  if (replacementId === levelId) throw new Error('A level cannot be replaced by itself');
  if (replacementId !== undefined) findItem(map.levels, replacementId, 'level');
  if (map.levels.length <= limits.minimumLevels) return fail('too-few');

  const levels = withoutItem(map.levels, levelId);
  if (use.ratings + use.outcomes === 0) return succeed({ ...map, levels });
  if (replacementId === undefined) return fail('level-in-use');

  const replaceRatings = (ratings: Record<Id, Id>): Record<Id, Id> =>
    Object.fromEntries(
      Object.entries(ratings).map(([skillId, id]) => [
        skillId,
        id === levelId ? replacementId : id,
      ]),
    );
  return succeed({
    ...map,
    levels,
    skills: map.skills.map((skill) => ({
      ...skill,
      outcomes: skill.outcomes.map((outcome) =>
        outcome.levelId === levelId ? { ...outcome, levelId: replacementId } : outcome,
      ),
    })),
    roles: map.roles.map((role) => ({
      ...role,
      ratings: {
        current: replaceRatings(role.ratings.current),
        desired: replaceRatings(role.ratings.desired),
      },
    })),
  });
}

function listLowestOutcomeIds(map: SkillsMap): Id[] {
  const lowestId = map.levels[0]?.id;
  return map.skills
    .flatMap(({ outcomes }) => outcomes)
    .filter(({ levelId }) => levelId === lowestId)
    .map(({ id }) => id);
}

/**
 * Counts the learning outcomes that `moveLevel` or `removeLevel` puts on the lowest level, where they
 * can never be missing. The ones that were on the lowest level already do not count.
 *
 * @param before the document without the change
 * @param after the document that the operation gave
 */
export function countNewOnLowestLevel(before: SkillsMap, after: SkillsMap): number {
  const alreadyLowest = new Set(listLowestOutcomeIds(before));
  return listLowestOutcomeIds(after).filter((id) => !alreadyLowest.has(id)).length;
}
