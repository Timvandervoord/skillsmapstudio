import type { z } from 'zod';
import { checkFields, type OperationResult, succeed } from './operation';
import { type SkillsMap, skillsMapSchema } from './schema';

const mappingFields = skillsMapSchema.pick({ title: true, description: true });

export type MappingFields = z.infer<typeof mappingFields>;

/** Changes the title, the description or both. */
export function updateMapping(map: SkillsMap, changes: Partial<MappingFields>): OperationResult {
  const checked = checkFields(mappingFields, { ...map, ...changes });
  return checked.ok ? succeed({ ...map, ...checked.fields }) : checked;
}
