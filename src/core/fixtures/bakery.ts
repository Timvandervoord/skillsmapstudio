import type { OperationResult } from '../operation';
import type { Id, OutcomeRow, SkillsMap } from '../schema';

/** Freezes everything, so that a function that changes its input throws. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

/** Gives the document of an operation that has to succeed. */
export function open(result: OperationResult): SkillsMap {
  if (!result.ok) throw new Error(result.error.code);
  return result.map;
}

/** Gives a valid id that is the same in every run. */
export function testId(number: number): Id {
  return `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
}

export const ids = {
  none: testId(1),
  some: testId(2),
  all: testId(3),
  baking: testId(11),
  selling: testId(12),
  cleaning: testId(13),
  bread: testId(21),
  cake: testId(22),
  greeting: testId(23),
  flourRow: testId(31),
  doughRow: testId(32),
  baker: testId(41),
  seller: testId(42),
  unused: testId(99),
};

function createRow(id: Id, object: string): OutcomeRow {
  return {
    id,
    type: 'knowledge',
    verb: '',
    object,
    preposition: '',
    context: '',
    verbParticle: '',
    requirement: '',
  };
}

export const bakery: SkillsMap = deepFreeze<SkillsMap>({
  format: 'skills-map',
  formatVersion: { major: 1, minor: 0 },
  id: testId(0),
  title: 'Bakery',
  description: 'Everyone in the shop',
  createdAt: '2026-03-01T09:00:00.000Z',
  updatedAt: '2026-03-02T09:00:00.000Z',
  levels: [
    { id: ids.none, name: 'None', taskDescription: '', personDescription: '' },
    { id: ids.some, name: 'Some', taskDescription: 'Simple', personDescription: 'Helper' },
    { id: ids.all, name: 'All', taskDescription: 'Complex', personDescription: 'Master' },
  ],
  skills: [
    {
      id: ids.baking,
      name: 'Baking',
      description: 'With yeast',
      outcomes: [
        {
          id: ids.bread,
          title: 'Bakes bread',
          levelId: ids.some,
          rows: [createRow(ids.flourRow, 'flour'), createRow(ids.doughRow, 'dough')],
        },
        { id: ids.cake, title: 'Bakes cake', levelId: ids.all, rows: [] },
      ],
    },
    {
      id: ids.selling,
      name: 'Selling',
      description: '',
      outcomes: [{ id: ids.greeting, title: 'Greets', levelId: ids.some, rows: [] }],
    },
    { id: ids.cleaning, name: 'Cleaning', description: '', outcomes: [] },
  ],
  roles: [
    {
      id: ids.baker,
      name: 'Baker',
      description: '',
      ratings: {
        current: { [ids.baking]: ids.some, [ids.selling]: ids.none },
        desired: { [ids.baking]: ids.all, [ids.selling]: ids.some },
      },
    },
    {
      id: ids.seller,
      name: 'Seller',
      description: 'At the counter',
      ratings: { current: { [ids.selling]: ids.some }, desired: {} },
    },
  ],
});
