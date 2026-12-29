import type { Level } from '../core/schema';
import type { Texts } from '../i18n/en';
import { listNewPlaces, type NewPlace } from '../state/level-list';
import { formatLevel, type Option } from './describe-level';

/** A change in the list of levels. */
export type LevelChange =
  | { code: 'added' | 'moved'; name: string; rank: number; count: number }
  | { code: 'removed'; name: string; count: number };

type LevelTexts = Texts['levelList'];

/** Tells screen readers what changed in the list. */
export function describeLevelChange(change: LevelChange, texts: LevelTexts): string {
  const start = `“${change.name}” ${texts[change.code]}`;
  const total = `${texts.count} ${change.count}.`;
  return change.code === 'removed' ? `${start} ${total}` : `${start} ${change.rank}. ${total}`;
}

/** Lists the places for a new level. The value is the id of the level above it, empty at the top. */
export function listPlaceOptions(levels: readonly Level[], { newPlace }: LevelTexts): Option[] {
  return listNewPlaces(levels).map((place) => ({
    value: place.above?.level.id ?? '',
    label: describePlace(place, newPlace),
  }));
}

function describePlace({ above, below }: NewPlace, texts: LevelTexts['newPlace']): string {
  if (above && below) {
    return `${texts.between} ${formatLevel(above)} ${texts.and} ${formatLevel(below)}`;
  }
  if (above) return `${texts.bottom} ${formatLevel(above)}`;
  return below ? `${texts.top} ${formatLevel(below)}` : '';
}

/**
 * Tells what a new level changes for the levels above it, if there are any.
 *
 * @param count how many levels there are now
 * @param hasRatings whether there is something that can have a gap
 */
export function explainNewPlace(
  { rank, below }: NewPlace,
  { count, hasRatings }: { count: number; hasRatings: boolean },
  { newPlace }: LevelTexts,
): string | undefined {
  const higher = count - rank;
  if (higher === 0) return undefined;
  const { lowest, higherNumber, effect } = newPlace;
  return [
    ...(below ? [] : [lowest]),
    `${higher} ${higher === 1 ? higherNumber.one : higherNumber.other}`,
    ...(hasRatings ? [effect] : []),
  ].join(' ');
}
