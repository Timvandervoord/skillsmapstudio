/** The parts of the app, as they appear after the # in the address. */
export const sections = ['skills', 'mapping', 'profile', 'gaps', 'levels'] as const;

export type Section = (typeof sections)[number];

/** Finds the section for `location.hash`. An unknown address shows the skills. */
export function findSection(hash: string): Section {
  return sections.find((section) => hash === `#${section}`) ?? 'skills';
}
