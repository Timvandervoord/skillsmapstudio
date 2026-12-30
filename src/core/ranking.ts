import type { RatingSide } from './role-operations';
import type { Id, LearningOutcome, Level, Role, Skill, SkillsMap } from './schema';

/** A level with its rank, which exists only in results and never in the document. */
export interface RankedLevel {
  level: Level;
  /** The position from low to high, starting at 0. */
  rank: number;
}

export interface RankedOutcome extends RankedLevel {
  outcome: LearningOutcome;
}

/** One kind of rating of one role. */
export interface RoleSide {
  role: Role;
  side: RatingSide;
}

export type LevelRanking = ReadonlyMap<Id, RankedLevel>;

/**
 * Looks up every level with its rank at once. Make it again after a change of the levels, because a
 * rank is a position and is never stored.
 */
export function rankLevels({ levels }: Pick<SkillsMap, 'levels'>): LevelRanking {
  return new Map(levels.map((level, rank) => [level.id, { level, rank }]));
}

function getRankedLevel(ranking: LevelRanking, levelId: Id): RankedLevel {
  const ranked = ranking.get(levelId);
  if (!ranked) throw new Error('The mapping does not have this level');
  return ranked;
}

/** Gives the level of a role for a skill, or null when it is not rated. That is not rank 0. */
export function findRatedLevel(
  ranking: LevelRanking,
  { role, side }: RoleSide,
  skill: Skill,
): RankedLevel | null {
  const levelId = role.ratings[side][skill.id];
  return levelId === undefined ? null : getRankedLevel(ranking, levelId);
}

/** Gives the learning outcomes with a level from low to high, and within a level in their own order. */
export function rankOutcomes(ranking: LevelRanking, skill: Skill): RankedOutcome[] {
  return skill.outcomes
    .flatMap((outcome) =>
      outcome.levelId === null ? [] : [{ outcome, ...getRankedLevel(ranking, outcome.levelId) }],
    )
    .sort((first, second) => first.rank - second.rank);
}

/**
 * Gives the learning outcomes without a level, in their own order. They are listed apart, because
 * nobody can tell whether they belong to a level.
 */
export function listOutcomesWithoutLevel(skill: Skill): LearningOutcome[] {
  return skill.outcomes.filter(({ levelId }) => levelId === null);
}
