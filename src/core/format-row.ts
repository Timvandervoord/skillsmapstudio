import type { OutcomeRow } from './schema';

/** Makes a sentence of a row, such as "Haalt bestellingen op bij leveranciers". */
export function formatRow(row: OutcomeRow): string {
  return [row.verb, row.object, row.verbParticle, row.preposition, row.context, row.requirement]
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
