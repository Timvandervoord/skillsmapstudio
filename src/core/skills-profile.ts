import { findItem } from './operation';
import {
  findRatedLevel,
  listOutcomesWithoutLevel,
  type RankedLevel,
  type RankedOutcome,
  rankLevels,
  rankOutcomes,
  type RoleSide,
} from './ranking';
import type { RatingSide } from './role-operations';
import type { Id, LearningOutcome, Skill, SkillsMap } from './schema';

export interface ProfileSkill {
  skill: Skill;
  /** Null when the skill is not rated. Then there are no learning outcomes either. */
  level: RankedLevel | null;
  /** Up to and including the level of the role, from low to high. */
  outcomes: RankedOutcome[];
  outcomesWithoutLevel: LearningOutcome[];
}

export interface SkillsProfile extends RoleSide {
  /** Every skill, in the order of the mapping. */
  skills: ProfileSkill[];
}

/**
 * Collects the levels of one role with the learning outcomes that belong to them.
 *
 * @throws when the role does not exist
 */
export function buildProfile(
  map: SkillsMap,
  roleId: Id,
  side: RatingSide = 'desired',
): SkillsProfile {
  const role = findItem(map.roles, roleId, 'role');
  const ranking = rankLevels(map);
  const skills = map.skills.map((skill): ProfileSkill => {
    const level = findRatedLevel(ranking, { role, side }, skill);
    if (level === null) return { skill, level, outcomes: [], outcomesWithoutLevel: [] };
    return {
      skill,
      level,
      outcomes: rankOutcomes(ranking, skill).filter(({ rank }) => rank <= level.rank),
      outcomesWithoutLevel: listOutcomesWithoutLevel(skill),
    };
  });
  return { role, side, skills };
}
