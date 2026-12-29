import type { SkillsMap } from '../core/schema';

/** The parts of the app, as they appear after the # in the address. */
export const sections = ['skills', 'mapping', 'profile', 'gaps', 'levels'] as const;

export type Section = (typeof sections)[number];

/** Finds the section for `location.hash`. An unknown address shows the skills. */
export function findSection(hash: string): Section {
  return sections.find((section) => hash === `#${section}`) ?? 'skills';
}

/** Tells whether the mapping has information that belongs in this section. */
export function hasContentFor(section: Section, { levels, skills, roles }: SkillsMap): boolean {
  switch (section) {
    case 'skills':
      return skills.length > 0;
    case 'mapping':
      return skills.length > 0 || roles.length > 0;
    case 'profile':
      return roles.length > 0;
    case 'gaps':
      return roles.some(({ ratings }) =>
        Object.values(ratings).some((levelBySkill) => Object.keys(levelBySkill).length > 0),
      );
    case 'levels':
      return levels.length > 0;
  }
}
