import { expect, it } from 'vitest';
import { formatRow } from './format-row';
import type { OutcomeRow } from './schema';

const empty: OutcomeRow = {
  id: '',
  type: 'skill',
  verb: '',
  object: '',
  preposition: '',
  context: '',
  verbParticle: '',
  requirement: '',
};

it.each<[Partial<OutcomeRow>, string]>([
  // The table in docs/ontwerp.md, chapter 5.
  [
    {
      verb: 'Haalt',
      object: 'bestellingen',
      preposition: 'bij',
      context: 'leveranciers',
      verbParticle: 'op',
    },
    'Haalt bestellingen op bij leveranciers',
  ],
  [
    { verb: 'Vertaalt', object: 'klachten', preposition: 'naar', context: 'verbeterpunten' },
    'Vertaalt klachten naar verbeterpunten',
  ],
  [{ type: 'knowledge', object: 'soorten gereedschap' }, 'soorten gereedschap'],
  // Every part, in order.
  [
    {
      requirement: '6',
      context: '5',
      preposition: '4',
      verbParticle: '3',
      object: '2',
      verb: '1',
    },
    '1 2 3 4 5 6',
  ],
  [{}, ''],
  [{ verb: '  ', object: ' \n' }, ''],
  [
    { verb: ' Bakes ', object: 'rye   bread', context: '\tevery\r\nday ' },
    'Bakes rye bread every day',
  ],
])('makes a sentence of %j', (parts, sentence) => {
  expect(formatRow({ ...empty, ...parts })).toBe(sentence);
});
