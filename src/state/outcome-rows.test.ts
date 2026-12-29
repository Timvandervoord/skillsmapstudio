import { expect, it } from 'vitest';
import type { OutcomeRow } from '../core/schema';
import { findFilledColumns, findNewRowType, hasExtraText } from './outcome-rows';

const empty: OutcomeRow = {
  id: 'row',
  type: 'knowledge',
  verb: '',
  object: '',
  preposition: '',
  context: '',
  verbParticle: '',
  requirement: '',
};

it('shows only the columns with something to see, in the order of the sentence', () => {
  const rows = [
    { ...empty, context: 'team', verbParticle: 'up', preposition: ' \u200b' },
    { ...empty, verb: 'Picks' },
  ];
  expect(findFilledColumns(rows)).toEqual(['verb', 'verbParticle', 'context']);
  expect(findFilledColumns([empty])).toEqual([]);
  expect(findFilledColumns([])).toEqual([]);
});

it.each([
  [{ verb: 'Picks', object: 'orders', preposition: 'with', context: 'team' }, false],
  [{ verbParticle: 'up' }, true],
  [{ requirement: 'weekly' }, true],
  [{ requirement: ' \u200b' }, false],
])('knows whether %j needs the extra fields', (texts, expected) => {
  expect(hasExtraText([empty, { ...empty, ...texts }])).toBe(expected);
});

it('gives a new row the type of the one above, and the first a responsibility', () => {
  expect(findNewRowType([])).toBe('responsibility');
  expect(findNewRowType([{ ...empty, type: 'skill' }, empty])).toBe('knowledge');
});
