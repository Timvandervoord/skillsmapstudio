import type { Skill } from '../core/schema';
import type { SkillsProfile } from '../core/skills-profile';
import type { Texts } from '../i18n/en';

/** Tells how many skills of a profile are not rated, and whether there are any. */
export function describeProfileRatings(
  { skills }: SkillsProfile,
  { profile, gapAnalysis }: Pick<Texts, 'profile' | 'gapAnalysis'>,
): { text: string; hasUnrated: boolean } {
  const unratedCount = skills.filter(({ level }) => level === null).length;
  if (unratedCount === 0) return { text: gapAnalysis.allRated, hasUnrated: false };
  if (unratedCount === skills.length) return { text: profile.noneRated, hasUnrated: true };
  const { one, other } = profile.unratedSkills;
  return { text: `${unratedCount} ${unratedCount === 1 ? one : other}`, hasUnrated: true };
}

/** Explains why a rated skill shows no learning outcomes with a level. */
export function describeNoOutcomes(
  { outcomes }: Skill,
  { profile }: Pick<Texts, 'profile'>,
): string {
  return outcomes.length === 0 ? profile.noOutcomes : profile.noOutcomesToLevel;
}
