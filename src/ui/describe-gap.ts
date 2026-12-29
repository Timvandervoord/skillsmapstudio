import type { GapAnalysis, GapSide } from '../core/gap-analysis';
import type { GapEnd } from '../state/gap-choices.svelte';
import type { RatingSide } from '../core/role-operations';
import type { Id, Role } from '../core/schema';
import type { Texts } from '../i18n/en';

type GapTexts = Texts['gapAnalysis'];

function isNothingRated({ skills, unratedCount }: GapAnalysis): boolean {
  return unratedCount === skills.length;
}

/** Tells how large all gaps are together, and how many skills are not in that number. */
export function describeTotals(
  analysis: GapAnalysis,
  texts: GapTexts,
): { total: string; ratings: string } {
  const { totalGap, unratedCount } = analysis;
  // A total of 0 would look as if everything is fine.
  if (isNothingRated(analysis)) {
    return { total: `${texts.total} ${texts.totalUnknown}`, ratings: texts.noneRated };
  }
  const { levels, unratedSkills } = texts;
  return {
    total: `${texts.total} ${totalGap} ${totalGap === 1 ? levels.one : levels.other}`,
    ratings:
      unratedCount === 0
        ? texts.allRated
        : `${unratedCount} ${unratedCount === 1 ? unratedSkills.one : unratedSkills.other}`,
  };
}

/** Explains why there are no learning outcomes to show, or gives nothing when there is a gap. */
export function describeNoGaps(analysis: GapAnalysis, texts: GapTexts): string | undefined {
  if (isNothingRated(analysis)) return texts.missingUnknown;
  return analysis.totalGap === 0 ? texts.noGaps : undefined;
}

/** Gives every role a name that no other role has: with a number when several have the same name. */
export function nameRoles(roles: readonly Role[]): Map<Id, string> {
  const taken = new Set(roles.map(({ name }) => name));
  const findFreeName = (name: string) => {
    let number = 1;
    while (taken.has(`${name} (${number})`)) number += 1;
    return `${name} (${number})`;
  };
  return new Map(
    roles.map(({ id, name }) => {
      const isUnique = roles.filter((role) => role.name === name).length === 1;
      const visibleName = isUnique ? name : findFreeName(name);
      taken.add(visibleName);
      return [id, visibleName];
    }),
  );
}

/** Names one side of the comparison: which role, and its current or desired levels. */
export function describeSide(
  roleName: string,
  side: RatingSide,
  { sides }: Pick<Texts['matrix'], 'sides'>,
): string {
  return `${roleName}, ${sides[side].toLowerCase()}`;
}

/** Names both sides of the comparison, each in full, for a place without the choices themselves. */
export function describeComparison(
  roles: readonly Role[],
  sides: Record<GapEnd, GapSide>,
  { gapAnalysis, matrix }: Pick<Texts, 'gapAnalysis' | 'matrix'>,
): string[] {
  const roleNames = nameRoles(roles);
  const describe = (end: GapEnd) =>
    `${gapAnalysis[end]}: ${describeSide(roleNames.get(sides[end].roleId) ?? '', sides[end].side, matrix)}.`;
  return [describe('from'), describe('to')];
}

/** Names one side without its role, such as "From, current". */
export function describeEnd(
  end: GapEnd,
  side: RatingSide,
  { gapAnalysis, matrix }: Pick<Texts, 'gapAnalysis' | 'matrix'>,
): string {
  return `${gapAnalysis[end]}, ${matrix.sides[side].toLowerCase()}`;
}
