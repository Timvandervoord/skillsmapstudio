import { findItem } from './operation';
import {
  findRatedLevel,
  type LevelRanking,
  listOutcomesWithoutLevel,
  type RankedLevel,
  type RankedOutcome,
  rankLevels,
  rankOutcomes,
  type RoleSide,
} from './ranking';
import type { RatingSide } from './role-operations';
import type { Id, LearningOutcome, Skill, SkillsMap } from './schema';

/** One side of a comparison, as a user chooses it. */
export interface GapSide {
  roleId: Id;
  side: RatingSide;
}

export type GapStatus = 'unrated' | 'gap' | 'met' | 'surplus';

export interface SkillGap {
  skill: Skill;
  /** Null when this side is not rated. */
  from: RankedLevel | null;
  to: RankedLevel | null;
  status: GapStatus;
  /** The number of ranks to go: 0 when there is nothing to gain, null when it is unknown. */
  gap: number | null;
  /** Only with status `gap`: above the rank of `from`, up to and including `to`, from low to high. */
  missingOutcomes: RankedOutcome[];
  /** Only with status `gap`. */
  outcomesWithoutLevel: LearningOutcome[];
}

export interface GapAnalysis {
  from: RoleSide;
  to: RoleSide;
  /** Every skill, in the order of the mapping. */
  skills: SkillGap[];
  /** The sum of all gaps. A surplus takes nothing off, and unrated skills are not in it. */
  totalGap: number;
  unratedCount: number;
}

export type GapResult =
  { ok: true; analysis: GapAnalysis } | { ok: false; error: { code: 'same-side' } };

/**
 * Chooses the sides to start with: from now to later. A first role without any current rating, such
 * as one that only describes a job, takes part with its desired ratings.
 *
 * @throws when a role does not exist
 */
export function chooseSides(
  map: SkillsMap,
  fromRoleId: Id,
  toRoleId: Id,
): { from: GapSide; to: GapSide } {
  const { ratings } = findItem(map.roles, fromRoleId, 'role');
  findItem(map.roles, toRoleId, 'role');
  const useDesired = fromRoleId !== toRoleId && Object.keys(ratings.current).length === 0;
  return {
    from: { roleId: fromRoleId, side: useDesired ? 'desired' : 'current' },
    to: { roleId: toRoleId, side: 'desired' },
  };
}

function compareLevels(
  from: RankedLevel | null,
  to: RankedLevel | null,
): { status: GapStatus; gap: number | null } {
  if (from === null || to === null) return { status: 'unrated', gap: null };
  if (to.rank > from.rank) return { status: 'gap', gap: to.rank - from.rank };
  return { status: to.rank === from.rank ? 'met' : 'surplus', gap: 0 };
}

function analyseSkill(ranking: LevelRanking, skill: Skill, from: RoleSide, to: RoleSide): SkillGap {
  const fromLevel = findRatedLevel(ranking, from, skill);
  const toLevel = findRatedLevel(ranking, to, skill);
  const compared = compareLevels(fromLevel, toLevel);
  const base = { skill, from: fromLevel, to: toLevel, ...compared };
  if (fromLevel === null || toLevel === null || compared.status !== 'gap') {
    return { ...base, missingOutcomes: [], outcomesWithoutLevel: [] };
  }
  return {
    ...base,
    missingOutcomes: rankOutcomes(ranking, skill).filter(
      ({ rank }) => rank > fromLevel.rank && rank <= toLevel.rank,
    ),
    outcomesWithoutLevel: listOutcomesWithoutLevel(skill),
  };
}

/**
 * Compares two sides skill by skill.
 *
 * @returns the error `same-side` when both sides are the same
 * @throws when a role does not exist
 */
export function analyseGap(map: SkillsMap, from: GapSide, to: GapSide): GapResult {
  const fromSide = { role: findItem(map.roles, from.roleId, 'role'), side: from.side };
  const toSide = { role: findItem(map.roles, to.roleId, 'role'), side: to.side };
  if (from.roleId === to.roleId && from.side === to.side) {
    return { ok: false, error: { code: 'same-side' } };
  }

  const ranking = rankLevels(map);
  const skills = map.skills.map((skill) => analyseSkill(ranking, skill, fromSide, toSide));
  return {
    ok: true,
    analysis: {
      from: fromSide,
      to: toSide,
      skills,
      totalGap: skills.reduce((total, { gap }) => total + (gap ?? 0), 0),
      unratedCount: skills.filter(({ status }) => status === 'unrated').length,
    },
  };
}

/** In the order of the mapping, or with the largest gap first. */
export type SkillOrder = 'skills' | 'gap';

/**
 * Sorts the outcome of an analysis, which is in the order of the mapping. By gap, equal gaps keep
 * that order, and skills without a rating come last: their gap is unknown, which is not 0.
 */
export function sortSkillGaps(skills: readonly SkillGap[], order: SkillOrder): SkillGap[] {
  if (order === 'skills') return [...skills];
  return skills.toSorted((first, second) => (second.gap ?? -1) - (first.gap ?? -1));
}
