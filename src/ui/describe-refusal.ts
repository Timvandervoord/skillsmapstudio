import type { Texts } from '../i18n/en';
import type { ChangeError } from '../state/open-document.svelte';

/** Why the app did not do something. `busy`: it could not ask, because another action runs. */
export type Refusal = ChangeError | { code: 'busy' };

/** What the user was changing or adding. */
export type RefusedItem = keyof Texts['refusals']['tooMany'];

/** Explains a refusal. Every code has its own words, so a new code without them is a type error. */
export function describeRefusal(
  refusal: Refusal,
  item: RefusedItem,
  { refusals, mapping }: Pick<Texts, 'refusals' | 'mapping'>,
): string {
  switch (refusal.code) {
    case 'blank-name':
      return refusals.blankName;
    case 'text-too-long': {
      const isShort = refusal.field === 'name' || refusal.field === 'title';
      return isShort ? refusals.nameTooLong : refusals.textTooLong;
    }
    case 'too-many':
      return refusals.tooMany[item];
    case 'too-few':
      return refusals.tooFewLevels;
    case 'lowest-level':
      return refusals.lowestLevel;
    case 'level-in-use':
      return refusals.levelInUse;
    case 'document-too-large':
      return mapping.refused.size;
    case 'busy':
      return refusals.busy;
  }
}
