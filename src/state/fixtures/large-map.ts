import { bakery, deepFreeze, testId } from '../../core/fixtures/bakery';
import { limits } from '../../core/limits';
import type { SkillsMap } from '../../core/schema';
import { measureSkillsMap } from '../../core/skills-map-file';

/** Creates a valid mapping that takes exactly this number of bytes as a file. */
export function createLargeMap(bytes: number): SkillsMap {
  const lengths = Array.from({ length: limits.skills }, () => 0);
  const outcomesPerSkill = 6;
  const build = () => ({
    ...bakery,
    skills: lengths.map((length, index) => ({
      id: testId(1000 + index),
      name: `Skill ${index}`,
      description: 'x'.repeat(Math.min(length, limits.textLength)),
      outcomes: Array.from({ length: outcomesPerSkill }, (_, outcomeIndex) => {
        const id = 10_000 + index * 100 + outcomeIndex * 2;
        const start = limits.textLength * (outcomeIndex + 1);
        return {
          id: testId(id),
          title: 'Outcome',
          levelId: null,
          rows: [
            {
              id: testId(id + 1),
              type: 'skill' as const,
              verb: '',
              object: 'x'.repeat(Math.max(0, Math.min(length - start, limits.textLength))),
              preposition: '',
              context: '',
              verbParticle: '',
              requirement: '',
            },
          ],
        };
      }),
    })),
    roles: [],
  });
  let missing = bytes - measureSkillsMap(build());
  for (const index of lengths.keys()) {
    const length = Math.min(missing, limits.textLength * (outcomesPerSkill + 1));
    lengths[index] = length;
    missing -= length;
  }
  const map = build();
  if (measureSkillsMap(map) !== bytes) throw new Error('This size is not possible');
  return deepFreeze<SkillsMap>(map);
}
