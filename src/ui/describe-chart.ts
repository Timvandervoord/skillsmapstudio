import type { ChartContent } from '../core/chart-layout';
import type { GapSide } from '../core/gap-analysis';
import { type AxisRatings, profileChartSides } from '../core/radar-chart';
import type { RoleSide } from '../core/ranking';
import type { SkillsMap } from '../core/schema';
import type { Texts } from '../i18n/en';
import type { GapEnd } from '../state/gap-choices.svelte';
import { describeEnd, nameRoles } from './describe-gap';
import { getVisibleTitle } from './document-texts';

/** Everything that a radar chart says, also when no part of the page shows it. */
export interface DescribedChart {
  content: ChartContent;
  /** For screen readers. */
  description: string;
}

/**
 * Describes the chart of the gap analysis.
 *
 * @param skills the ones in the chart, which can be a part of the mapping
 */
export function describeGapChart(
  map: SkillsMap,
  sides: Record<GapEnd, GapSide>,
  skills: readonly AxisRatings[],
  texts: Texts,
): DescribedChart {
  const roleNames = nameRoles(map.roles);
  // The kind of rating comes first, because a long name is cut off.
  const nameEnd = (end: GapEnd) =>
    `${describeEnd(end, sides[end].side, texts)}: ${roleNames.get(sides[end].roleId) ?? ''}`;
  const names = { from: nameEnd('from'), to: nameEnd('to') };
  return describeChart(map, names, skills, texts.gapAnalysis.chart, texts);
}

/**
 * Describes the chart of a profile, which has one line.
 *
 * @param skills the ones in the chart, with their levels on the side that belongs to the profile
 */
export function describeProfileChart(
  map: SkillsMap,
  { role, side }: RoleSide,
  skills: readonly AxisRatings[],
  texts: Texts,
): DescribedChart {
  const name = `${texts.matrix.sides[side]}: ${nameRoles(map.roles).get(role.id) ?? ''}`;
  const names = { from: undefined, to: undefined, [profileChartSides[side]]: name };
  return describeChart(map, names, skills, texts.profile.chart, texts);
}

function describeChart(
  map: SkillsMap,
  { from, to }: Pick<ChartContent, GapEnd>,
  skills: readonly AxisRatings[],
  { summary, unratedGap }: { summary: string; unratedGap: string },
  texts: Texts,
): DescribedChart {
  const total = map.skills.length;
  const selection = describeSelection(skills.length, total, texts);
  const names = [from, to].filter((name) => name !== undefined);
  return {
    content: {
      title: getVisibleTitle(map.title, texts.mapping),
      from,
      to,
      selection: skills.length < total ? selection : undefined,
      levelsHeading: texts.radarChart.levels,
      unrated: texts.matrix.unrated,
      levels: map.levels,
      skills,
    },
    description: `${summary} ${[...names, selection].join('. ')}. ${unratedGap}`,
  };
}

/** Tells how many skills are in the chart, such as "12 of 30 skills". */
export function describeSelection(
  visible: number,
  total: number,
  { radarChart: { of, skills } }: Pick<Texts, 'radarChart'>,
): string {
  return `${visible} ${of} ${total} ${skills}`;
}
