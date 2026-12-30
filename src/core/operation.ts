import type { z } from 'zod';
import { type Id, isId, type SchemaErrorCode, type SkillsMap } from './schema';
import { listIds } from './skills-map-file';

export type OperationErrorCode =
  | Extract<SchemaErrorCode, 'blank-name' | 'text-too-long' | 'too-few' | 'too-many'>
  /** A learning outcome on the lowest level could never be missing. */
  | 'lowest-level'
  /** Choose a level that replaces the one to remove. */
  | 'level-in-use';

/** Something that a user can cause. Wrong ids and positions are programming errors, and throw. */
export interface OperationError {
  code: OperationErrorCode;
  /** The field of the input that is wrong. Absent when it is not about one field. */
  field?: string;
}

/** The new document. The original never changes, and both share the parts that are the same. */
export type OperationResult = { ok: true; map: SkillsMap } | { ok: false; error: OperationError };

/** The result of an operation that gave a new document. */
export function succeed(map: SkillsMap): OperationResult {
  return { ok: true, map };
}

/** The result of a refused operation. The key `field` is absent when it is not given, not undefined. */
export function fail(code: OperationErrorCode, field?: string) {
  const error: OperationError = field === undefined ? { code } : { code, field };
  return { ok: false as const, error };
}

/**
 * Checks fields with the same schema as a file. Only the fields in the schema come back, so that an
 * operation cannot change anything else, such as an id.
 *
 * @throws when a value is wrong in a way that a user cannot cause
 */
export function checkFields<Fields>(
  schema: z.ZodType<Fields>,
  input: unknown,
): { ok: true; fields: Fields } | { ok: false; error: OperationError } {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, fields: result.data };
  const issue = result.error.issues[0];
  const field = String(issue?.path[0]);
  if (issue?.message === 'blank-name' || issue?.message === 'text-too-long') {
    return fail(issue.message, field);
  }
  throw new Error(`Invalid value for ${field}`);
}

/** @throws when the id is not a UUID, or when anything in the document already has it */
export function assertNewId(map: SkillsMap, newId: Id): void {
  if (!isId(newId)) throw new Error('A new id must be a UUID');
  for (const { id } of listIds(map)) {
    if (id === newId) throw new Error('The new id is already taken');
  }
}

/** @throws when the item does not exist */
export function findItem<Item extends { id: Id }>(
  items: readonly Item[],
  id: Id,
  kind: string,
): Item {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`The mapping does not have this ${kind}`);
  return item;
}

/** Puts an item in the place of the one with the same id. */
export function replaceItem<Item extends { id: Id }>(items: readonly Item[], item: Item): Item[] {
  return items.map((candidate) => (candidate.id === item.id ? item : candidate));
}

/** Gives the list without the item with this id. A list that does not have it stays the same. */
export function withoutItem<Item extends { id: Id }>(items: readonly Item[], id: Id): Item[] {
  return items.filter((candidate) => candidate.id !== id);
}

/**
 * Inserts an item, after which it has this position.
 *
 * @throws when the list cannot have an item at this position
 */
export function insertItem<Item>(items: readonly Item[], item: Item, position: number): Item[] {
  if (!Number.isInteger(position) || position < 0 || position > items.length) {
    throw new RangeError('The list does not have this position');
  }
  return items.toSpliced(position, 0, item);
}

/** Leaves out the rating of one skill: the key disappears, because absent means not rated. */
export function withoutRating(ratings: Record<Id, Id>, skillId: Id): Record<Id, Id> {
  return Object.fromEntries(Object.entries(ratings).filter(([id]) => id !== skillId));
}
