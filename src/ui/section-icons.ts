import type { Section } from '../state/section';
import type { IconName } from './Icon.svelte';

export const sectionIcons: Record<Section, IconName> = {
  skills: 'list-check',
  mapping: 'table',
  profile: 'person-badge',
  gaps: 'pentagon-half',
  levels: 'ladder',
};
