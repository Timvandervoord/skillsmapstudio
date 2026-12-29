import type { Texts } from '../i18n/en';

/** A change in the list of skills. `position` starts at 0. */
export type SkillChange =
  | { code: 'added' | 'moved'; name: string; position: number; count: number }
  | { code: 'removed'; name: string; count: number };

/** Tells screen readers what changed in the list. */
export function describeSkillChange(change: SkillChange, texts: Texts['skillList']): string {
  const start = `“${change.name}” ${texts[change.code]}`;
  if (change.code === 'removed') return `${start} ${change.count}.`;
  return `${start} ${change.position + 1} ${texts.of} ${change.count}.`;
}
