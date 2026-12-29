import type { SkillsMap } from '../core/schema';
import { hasRatings } from './level-list';

export type GapNeed = 'skills' | 'roles' | 'ratings';

/** Lists what the mapping needs first, before there is anything to compare. */
export function listGapNeeds(map: SkillsMap): GapNeed[] {
  const needs: GapNeed[] = [];
  if (map.skills.length === 0) needs.push('skills');
  if (map.roles.length === 0) needs.push('roles');
  // Rating is only possible with skills and roles.
  return needs.length > 0 || hasRatings(map) ? needs : ['ratings'];
}
