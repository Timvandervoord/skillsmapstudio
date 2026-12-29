import type { Id, Skill, SkillsMap } from '../schema';
import { deepFreeze, testId } from './bakery';

/** The level of rank 3 has id `workshopLevelId(3)`. */
export const workshopLevelId = (rank: number): Id => testId(500 + rank);

export const workshopIds = {
  complaints: testId(511),
  planning: testId(512),
  consulting: testId(513),
  reporting: testId(514),
  purchasing: testId(515),
  stock: testId(516),
  planner: testId(521),
  supervisor: testId(522),
};

/** @param outcomes the title and rank of each learning outcome. Null is without a level. */
function createSkill(id: Id, name: string, outcomes: [string, number | null][]): Skill {
  return {
    id,
    name,
    description: '',
    outcomes: outcomes.map(([title, rank], index) => ({
      // The last three digits of the skill, and then the position of the outcome.
      id: testId(Number(id.slice(-3)) * 100 + index),
      title,
      levelId: rank === null ? null : workshopLevelId(rank),
      rows: [],
    })),
  };
}

/** The worked example in docs/plannen/mijlpaal-5.md, to check by hand. */
export const workshop: SkillsMap = deepFreeze<SkillsMap>({
  format: 'skills-map',
  formatVersion: { major: 1, minor: 0 },
  id: testId(500_000),
  title: 'Workshop',
  description: '',
  createdAt: '2026-03-01T09:00:00.000Z',
  updatedAt: '2026-03-01T09:00:00.000Z',
  levels: ['Unfamiliar', 'Aware', 'Assisted', 'Independent', 'Leading', 'Expert'].map(
    (name, rank) => ({
      id: workshopLevelId(rank),
      name,
      taskDescription: '',
      personDescription: '',
    }),
  ),
  skills: [
    createSkill(workshopIds.complaints, 'Handling complaints', [
      ['Records complaints', 2],
      ['Solves complaints', 3],
      ['Prevents complaints', 4],
      ['Improves the procedure', 5],
      ['Knows the house rules', null],
    ]),
    createSkill(workshopIds.planning, 'Planning', [['Plans for a team', 4]]),
    createSkill(workshopIds.consulting, 'Consulting', [['Leads a meeting', 3]]),
    createSkill(workshopIds.reporting, 'Reporting', [['Fills in a report', 1]]),
    createSkill(workshopIds.purchasing, 'Purchasing', [['Places an order', 1]]),
    createSkill(workshopIds.stock, 'Managing stock', []),
  ],
  roles: [
    {
      id: workshopIds.planner,
      name: 'Planner',
      description: '',
      ratings: {
        current: {
          [workshopIds.complaints]: workshopLevelId(2),
          [workshopIds.planning]: workshopLevelId(3),
          [workshopIds.consulting]: workshopLevelId(4),
          [workshopIds.purchasing]: workshopLevelId(0),
          [workshopIds.stock]: workshopLevelId(0),
        },
        desired: {
          [workshopIds.complaints]: workshopLevelId(4),
          [workshopIds.planning]: workshopLevelId(3),
          [workshopIds.consulting]: workshopLevelId(2),
          [workshopIds.reporting]: workshopLevelId(3),
          [workshopIds.purchasing]: workshopLevelId(1),
          [workshopIds.stock]: workshopLevelId(0),
        },
      },
    },
    {
      id: workshopIds.supervisor,
      name: 'Supervisor',
      description: '',
      ratings: {
        current: {},
        desired: {
          [workshopIds.complaints]: workshopLevelId(5),
          [workshopIds.planning]: workshopLevelId(4),
          [workshopIds.consulting]: workshopLevelId(4),
          [workshopIds.purchasing]: workshopLevelId(0),
          [workshopIds.stock]: workshopLevelId(2),
        },
      },
    },
  ],
});
