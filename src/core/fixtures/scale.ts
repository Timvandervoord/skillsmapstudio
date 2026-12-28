import type { Id, SkillsMap } from '../schema';
import { deepFreeze, testId } from './bakery';

export const roleA = testId(901);
export const roleB = testId(902);
export const levelId = (rank: number): Id => testId(100 + rank);
export const skillId = (index: number): Id => testId(200 + index);

export interface SkillPlan {
  /** Ranks. Null is not rated, for an outcome: without a level. */
  current: number | null;
  desired: number | null;
  /** The title and the rank of each learning outcome. */
  outcomes?: [string, number | null][];
}

function rate(ranks: (number | null)[]): Record<Id, Id> {
  return Object.fromEntries(
    ranks.flatMap((rank, index) => (rank === null ? [] : [[skillId(index), levelId(rank)]])),
  );
}

/** Creates a mapping where role A has the given ratings, and role B none. */
export function createScale(levelCount: number, skills: SkillPlan[]): SkillsMap {
  return deepFreeze<SkillsMap>({
    format: 'skills-map',
    formatVersion: { major: 1, minor: 0 },
    id: testId(900),
    title: '',
    description: '',
    createdAt: '2026-03-01T09:00:00.000Z',
    updatedAt: '2026-03-01T09:00:00.000Z',
    levels: Array.from({ length: levelCount }, (_, rank) => ({
      id: levelId(rank),
      name: `Level ${rank}`,
      taskDescription: '',
      personDescription: '',
    })),
    skills: skills.map(({ outcomes = [] }, index) => ({
      id: skillId(index),
      name: `Skill ${index}`,
      description: '',
      outcomes: outcomes.map(([title, rank], outcomeIndex) => ({
        id: testId(1000 * (index + 1) + outcomeIndex),
        title,
        levelId: rank === null ? null : levelId(rank),
        rows: [],
      })),
    })),
    roles: [
      {
        id: roleA,
        name: 'Role A',
        description: '',
        ratings: {
          current: rate(skills.map(({ current }) => current)),
          desired: rate(skills.map(({ desired }) => desired)),
        },
      },
      {
        id: roleB,
        name: 'Role B',
        description: '',
        ratings: { current: {}, desired: {} },
      },
    ],
  });
}
