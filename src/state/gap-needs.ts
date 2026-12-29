import type { GapResult } from '../core/gap-analysis';
import type { SkillsMap } from '../core/schema';
import { hasRatings } from './level-list';

export type ProfileNeed = 'skills' | 'roles';
export type GapNeed = ProfileNeed | 'ratings';
/** `same-side`: the user can solve this by choosing something else to compare. */
export type GapObstacle = GapNeed | 'same-side';

/** Lists what the mapping needs first, before there is a profile to show. */
export function listProfileNeeds(map: SkillsMap): ProfileNeed[] {
  const needs: ProfileNeed[] = [];
  if (map.skills.length === 0) needs.push('skills');
  if (map.roles.length === 0) needs.push('roles');
  return needs;
}

/** Lists what the mapping needs first, before there is anything to compare. */
export function listGapNeeds(map: SkillsMap): GapNeed[] {
  const needs = listProfileNeeds(map);
  // Rating is only possible with skills and roles.
  return needs.length > 0 || hasRatings(map) ? needs : ['ratings'];
}

/** Tells why there is no gap analysis, with what the user has to solve first. */
export function findGapObstacle(
  map: SkillsMap,
  result: GapResult | undefined,
): GapObstacle | undefined {
  return listGapNeeds(map)[0] ?? (result?.ok === false ? result.error.code : undefined);
}
