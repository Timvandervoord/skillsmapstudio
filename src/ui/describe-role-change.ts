import type { Texts } from '../i18n/en';

/** A change in the list of roles, with how many there are now. */
export interface RoleChange {
  code: 'added' | 'removed';
  name: string;
  count: number;
}

/** Tells screen readers what changed in the list. */
export function describeRoleChange(change: RoleChange, texts: Texts['roleList']): string {
  return `“${change.name}” ${texts[change.code]} ${texts.count} ${change.count}.`;
}
