import type { RatingSide } from '../core/role-operations';
import type { Level } from '../core/schema';
import type { Texts } from '../i18n/en';
import { formatLevel, type Option } from './describe-level';

type MatrixTexts = Texts['matrix'];

/** Lists what a cell of the matrix can have. The empty value is not rated, which is not level 0. */
export function listRatingOptions(
  levels: readonly Level[],
  { unrated }: Pick<MatrixTexts, 'unrated'>,
): Option[] {
  return [
    // A cell only has room for the dash. The words are for the open list and for screen readers.
    { value: '', label: `– ${unrated}` },
    ...levels.map((level, rank) => ({ value: level.id, label: formatLevel({ level, rank }) })),
  ];
}

/** Names a cell of the matrix, for people who do not see in which row and column it is. */
export function nameRating(
  { skill, role, side }: { skill: string; role: string; side: RatingSide },
  { sides }: Pick<MatrixTexts, 'sides'>,
): string {
  return `${skill}, ${role}, ${sides[side].toLowerCase()}`;
}
