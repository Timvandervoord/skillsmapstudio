import type { OutcomeRow } from '../core/schema';
import { hasVisibleText } from '../core/visible-text';

/** The texts of a row, in the order of the sentence. */
export const rowColumns = [
  'verb',
  'object',
  'verbParticle',
  'preposition',
  'context',
  'requirement',
] as const;

export type RowColumn = (typeof rowColumns)[number];

/** The columns that only some learning outcomes need. */
export const extraColumns: readonly RowColumn[] = ['verbParticle', 'requirement'];

/** Finds the columns in which at least one row has something to see. */
export function findFilledColumns(rows: readonly OutcomeRow[]): RowColumn[] {
  return rowColumns.filter((column) => rows.some((row) => hasVisibleText(row[column])));
}

export function hasExtraText(rows: readonly OutcomeRow[]): boolean {
  return findFilledColumns(rows).some((column) => extraColumns.includes(column));
}

/** Gives a new row the type of the row above it. */
export function findNewRowType(rows: readonly OutcomeRow[]): OutcomeRow['type'] {
  return rows.at(-1)?.type ?? 'responsibility';
}
