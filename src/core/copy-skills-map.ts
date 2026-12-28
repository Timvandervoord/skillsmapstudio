import { limits } from './limits';
import { currentVersion, type Id, type SkillsMap } from './schema';
import { listIds } from './skills-map-file';

export interface CopyInput {
  /**
   * Is shortened at the end when it is too long. Put an added word at the start, as in "Copy of …":
   * at the end it would disappear from a long title, and the copy would get the same file name.
   */
  title: string;
  /** ISO 8601 in UTC, as `Date.toISOString` gives. */
  now: string;
  /** Has to give a new id each time. */
  createId: () => Id;
}

/**
 * Copies a mapping, with a new id for everything in it. The copy counts as made now.
 *
 * @throws when the mapping refers to something that it does not have
 */
export function copySkillsMap(map: SkillsMap, { title, now, createId }: CopyInput): SkillsMap {
  const newIds = new Map<Id, Id>();
  for (const { id } of listIds(map)) newIds.set(id, createId());

  function renew(id: Id): Id {
    const newId = newIds.get(id);
    if (newId === undefined) throw new Error('The mapping has a reference to something missing');
    return newId;
  }
  function renewRatings(ratings: Record<Id, Id>): Record<Id, Id> {
    return Object.fromEntries(
      Object.entries(ratings).map(([skillId, levelId]) => [renew(skillId), renew(levelId)]),
    );
  }

  return {
    ...map,
    formatVersion: { ...currentVersion },
    id: renew(map.id),
    title: shortenTitle(title),
    createdAt: now,
    updatedAt: now,
    levels: map.levels.map((level) => ({ ...level, id: renew(level.id) })),
    skills: map.skills.map((skill) => ({
      ...skill,
      id: renew(skill.id),
      outcomes: skill.outcomes.map((outcome) => ({
        ...outcome,
        id: renew(outcome.id),
        levelId: outcome.levelId === null ? null : renew(outcome.levelId),
        rows: outcome.rows.map((row) => ({ ...row, id: renew(row.id) })),
      })),
    })),
    roles: map.roles.map((role) => ({
      ...role,
      id: renew(role.id),
      ratings: {
        current: renewRatings(role.ratings.current),
        desired: renewRatings(role.ratings.desired),
      },
    })),
  };
}

function shortenTitle(title: string): string {
  // Some characters, such as emoji, take two code units. Half of one is not text.
  return title.slice(0, limits.nameLength).replace(/\p{Surrogate}$/u, '');
}
