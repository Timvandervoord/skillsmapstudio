import {
  countLevelUse,
  countNewOnLowestLevel,
  countRankChanges,
  moveLevel,
  removeLevel,
} from '../core/level-operations';
import type { Id, Level, SkillsMap } from '../core/schema';
import { getRank } from '../core/skills-map';
import { askFirst, changeDocument, type ConfirmedResult } from './ask-first';
import type { Conversation, LevelMove, Replacement } from './conversation.svelte';
import type { OpenDocument } from './open-document.svelte';

/** Moves and removes levels. Asks first when ratings or learning outcomes change along with them. */
export class LevelChanges {
  readonly #document: OpenDocument;
  readonly #conversation: Conversation;

  constructor(document: OpenDocument, conversation: Conversation) {
    this.#document = document;
    this.#conversation = conversation;
  }

  /** @param rank the rank after moving */
  async moveLevel(levelId: Id, rank: number): Promise<ConfirmedResult> {
    const { map } = this.#document;
    if (!map || !findLevel(map, levelId) || getRank(map, levelId) === rank) return 'kept';
    const moved = moveLevel(map, levelId, rank);
    if (!moved.ok) return moved;

    const move = () => {
      const current = this.#document.map;
      const isPossible = findLevel(current, levelId) && current?.levels[rank];
      return isPossible
        ? changeDocument(this.#document, (latest) => moveLevel(latest, levelId, rank))
        : 'kept';
    };
    const use = countRankChanges(map, levelId, rank);
    if (use.ratings + use.outcomes === 0) return move();
    const moves = listMoves(map, moved.map, levelId);
    const newOnLowest = countNewOnLowestLevel(map, moved.map);
    return askFirst(
      this.#conversation,
      (answer) => ({ code: 'move-level', moves, use, newOnLowest, answer }),
      move,
    );
  }

  /** Lets the user choose a level that takes over the ratings and learning outcomes, if there are any. */
  async removeLevel(levelId: Id): Promise<ConfirmedResult> {
    const { map } = this.#document;
    const level = findLevel(map, levelId);
    if (!map || !level) return 'kept';
    const { name } = level;

    const removed = removeLevel(map, levelId);
    if (removed.ok) {
      const remove = () => this.#remove(levelId);
      const newOnLowest = countNewOnLowestLevel(map, removed.map);
      if (newOnLowest === 0) return remove();
      return askFirst(
        this.#conversation,
        (answer) => ({ code: 'remove-level', name, newOnLowest, answer }),
        remove,
      );
    }
    if (removed.error.code !== 'level-in-use') return removed;

    const use = countLevelUse(map, levelId);
    const isLowest = getRank(map, levelId) === 0;
    const replacements = listReplacements(map, levelId);
    return askFirst(
      this.#conversation,
      (answer) => ({ code: 'replace-level', name, isLowest, use, replacements, answer }),
      ({ replacementId }: { replacementId: Id }) => this.#remove(levelId, replacementId),
    );
  }

  #remove(levelId: Id, replacementId?: Id): ConfirmedResult {
    const { map } = this.#document;
    if (!findLevel(map, levelId)) return 'kept';
    if (replacementId !== undefined && !findLevel(map, replacementId)) return 'kept';
    return changeDocument(this.#document, (current) =>
      removeLevel(current, levelId, replacementId),
    );
  }
}

function findLevel(map: SkillsMap | undefined, levelId: Id): Level | undefined {
  return map?.levels.find(({ id }) => id === levelId);
}

/** Lists the levels with another rank from low to high, but the one that the user moves comes first. */
function listMoves(before: SkillsMap, after: SkillsMap, levelId: Id): LevelMove[] {
  const moves = before.levels
    .map(({ id, name }, from) => ({ id, name, from, to: getRank(after, id) }))
    .filter(({ from, to }) => from !== to);
  return [
    ...moves.filter(({ id }) => id === levelId),
    ...moves.filter(({ id }) => id !== levelId),
  ].map(({ name, from, to }) => ({ name, from, to }));
}

function listReplacements(map: SkillsMap, levelId: Id): Replacement[] {
  return map.levels.flatMap((level, rank) => {
    if (level.id === levelId) return [];
    const result = removeLevel(map, levelId, level.id);
    return result.ok ? [{ level, rank, newOnLowest: countNewOnLowestLevel(map, result.map) }] : [];
  });
}
