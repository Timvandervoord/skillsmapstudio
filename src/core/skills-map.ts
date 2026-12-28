import { currentVersion, type Id, type SkillsMap } from './schema';

/** The texts of a level that does not have an id yet. */
export interface LevelTexts {
  name: string;
  taskDescription?: string;
  personDescription?: string;
}

export interface NewSkillsMap {
  id: Id;
  /** ISO 8601 in UTC, as `Date.toISOString` gives. */
  now: string;
  /** From low to high. */
  levels: readonly (LevelTexts & { id: Id })[];
}

/** Gives a new id. The only function in core with a different result each time. */
export function createId(): Id {
  return crypto.randomUUID();
}

/** Creates a mapping without a title, skills and roles. The caller provides everything that varies. */
export function createSkillsMap({ id, now, levels }: NewSkillsMap): SkillsMap {
  return {
    format: 'skills-map',
    formatVersion: { ...currentVersion },
    id,
    title: '',
    description: '',
    createdAt: now,
    updatedAt: now,
    levels: levels.map((level) => ({
      id: level.id,
      name: level.name,
      taskDescription: level.taskDescription ?? '',
      personDescription: level.personDescription ?? '',
    })),
    skills: [],
    roles: [],
  };
}

/**
 * Gives the rank of a level: its position from low to high, starting at 0.
 *
 * @throws when the mapping does not have the level
 */
export function getRank(map: SkillsMap, levelId: Id): number {
  const rank = map.levels.findIndex(({ id }) => id === levelId);
  if (rank === -1) throw new Error('The mapping does not have this level');
  return rank;
}
