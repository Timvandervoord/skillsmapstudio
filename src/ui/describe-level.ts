import type { Id, SkillsMap } from '../core/schema';
import { isLowestLevel, listOutcomeLevels } from '../core/skill-operations';
import { type RankedLevel, rankLevels } from '../core/ranking';

/** One line in a list to choose from. */
export interface Option {
  value: string;
  label: string;
  /** Can be the current value, but not chosen. */
  disabled?: boolean;
}

/** Gives the number and the name of a level, such as "3 Competent". */
export function formatLevel({ level, rank }: RankedLevel): string {
  return `${rank} ${level.name}`;
}

/** Gives the number and the name of a level, or that there is none. */
export function describeLevel(
  map: SkillsMap,
  levelId: Id | null,
  { noLevel }: { noLevel: string },
): string {
  const ranked = levelId === null ? undefined : rankLevels(map).get(levelId);
  return ranked ? formatLevel(ranked) : noLevel;
}

/** Lists what a learning outcome can get as level, with the lowest one only if it already has that. */
export function listLevelOptions(
  map: SkillsMap,
  levelId: Id | null,
  texts: { noLevel: string },
): Option[] {
  const describe = (id: Id) => ({ value: id, label: describeLevel(map, id, texts) });
  return [
    { value: '', label: texts.noLevel },
    ...(levelId !== null && isLowestLevel(map, levelId)
      ? [{ ...describe(levelId), disabled: true }]
      : []),
    ...listOutcomeLevels(map).map(({ id }) => describe(id)),
  ];
}
