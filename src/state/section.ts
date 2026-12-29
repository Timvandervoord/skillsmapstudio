import type { SkillsMap } from '../core/schema';
import { hasRatings } from './level-list';

/** The parts of the app, as they appear after the # in the address. */
export const sections = ['skills', 'mapping', 'profile', 'gaps', 'levels'] as const;

export type Section = (typeof sections)[number];

/** Finds the section for `location.hash`. An unknown address shows the skills. */
export function findSection(hash: string): Section {
  return sections.find((section) => hash === `#${section}`) ?? 'skills';
}

/** Tells whether the mapping has information for a section that the app cannot show yet. */
export function hasContentFor(section: 'profile' | 'gaps', map: SkillsMap): boolean {
  return section === 'gaps' ? hasRatings(map) : map.roles.length > 0;
}
