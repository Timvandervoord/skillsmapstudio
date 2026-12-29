import type { z } from 'zod';
import { formatRow } from './format-row';
import { limits } from './limits';
import {
  assertNewId,
  checkFields,
  fail,
  findItem,
  insertItem,
  type OperationResult,
  replaceItem,
  succeed,
  withoutItem,
  withoutRating,
} from './operation';
import {
  type Id,
  type LearningOutcome,
  type Level,
  learningOutcomeSchema,
  outcomeRowSchema,
  type Skill,
  type SkillsMap,
  skillSchema,
} from './schema';
import { getRank } from './skills-map';
import { hasVisibleText } from './visible-text';

const skillFields = skillSchema.omit({ id: true, outcomes: true });
const outcomeFields = learningOutcomeSchema.omit({ id: true, rows: true });
const rowFields = outcomeRowSchema.omit({ id: true });

export type SkillFields = z.infer<typeof skillFields>;
export type OutcomeFields = z.infer<typeof outcomeFields>;
export type RowFields = z.infer<typeof rowFields>;

function replaceSkill(map: SkillsMap, skill: Skill): SkillsMap {
  return { ...map, skills: replaceItem(map.skills, skill) };
}

/** @throws when the learning outcome does not exist */
function findSkillOfOutcome(map: SkillsMap, outcomeId: Id): Skill {
  const skill = map.skills.find(({ outcomes }) => outcomes.some(({ id }) => id === outcomeId));
  if (!skill) throw new Error('The mapping does not have this learning outcome');
  return skill;
}

function findOutcome(map: SkillsMap, outcomeId: Id): LearningOutcome {
  return findItem(findSkillOfOutcome(map, outcomeId).outcomes, outcomeId, 'learning outcome');
}

function replaceOutcome(map: SkillsMap, outcome: LearningOutcome): SkillsMap {
  const skill = findSkillOfOutcome(map, outcome.id);
  return replaceSkill(map, { ...skill, outcomes: replaceItem(skill.outcomes, outcome) });
}

/** @throws when the row does not exist */
function findOutcomeOfRow(map: SkillsMap, rowId: Id): LearningOutcome {
  const outcome = map.skills
    .flatMap(({ outcomes }) => outcomes)
    .find(({ rows }) => rows.some(({ id }) => id === rowId));
  if (!outcome) throw new Error('The mapping does not have this row');
  return outcome;
}

/** Adds a skill at the end, without learning outcomes or ratings. */
export function addSkill(
  map: SkillsMap,
  { id, ...input }: { id: Id; name: string } & Partial<SkillFields>,
): OperationResult {
  assertNewId(map, id);
  if (map.skills.length >= limits.skills) return fail('too-many');
  const checked = checkFields(skillFields, { description: '', ...input });
  if (!checked.ok) return checked;
  return succeed({ ...map, skills: [...map.skills, { id, ...checked.fields, outcomes: [] }] });
}

/** Changes the name, the description or both. */
export function updateSkill(
  map: SkillsMap,
  skillId: Id,
  changes: Partial<SkillFields>,
): OperationResult {
  const skill = findItem(map.skills, skillId, 'skill');
  const checked = checkFields(skillFields, { ...skill, ...changes });
  return checked.ok ? succeed(replaceSkill(map, { ...skill, ...checked.fields })) : checked;
}

/** @param position the position after moving, starting at 0 */
export function moveSkill(map: SkillsMap, skillId: Id, position: number): OperationResult {
  const skill = findItem(map.skills, skillId, 'skill');
  return succeed({
    ...map,
    skills: insertItem(withoutItem(map.skills, skillId), skill, position),
  });
}

/** What disappears together with a skill. */
export interface SkillContent {
  outcomes: number;
  /** Current and desired together, in all roles. */
  ratings: number;
  /** Whether there is a description with something to see. */
  hasDescription: boolean;
}

/**
 * Counts what goes with a skill in `removeSkill`.
 *
 * @throws when the skill does not exist
 */
export function countSkillContent(map: SkillsMap, skillId: Id): SkillContent {
  const { outcomes, description } = findItem(map.skills, skillId, 'skill');
  const sides = map.roles.flatMap(({ ratings }) => [ratings.current, ratings.desired]);
  return {
    outcomes: outcomes.length,
    ratings: sides.filter((ratings) => Object.hasOwn(ratings, skillId)).length,
    hasDescription: hasVisibleText(description),
  };
}

/** Removes a skill with its learning outcomes and with its ratings in every role. */
export function removeSkill(map: SkillsMap, skillId: Id): OperationResult {
  findItem(map.skills, skillId, 'skill');
  return succeed({
    ...map,
    skills: withoutItem(map.skills, skillId),
    roles: map.roles.map((role) => ({
      ...role,
      ratings: {
        current: withoutRating(role.ratings.current, skillId),
        desired: withoutRating(role.ratings.desired, skillId),
      },
    })),
  });
}

/**
 * Tells whether this is the lowest level, which nobody can choose for a learning outcome. One can
 * still end up there when levels are moved or removed.
 *
 * @throws when the level does not exist
 */
export function isLowestLevel(map: SkillsMap, levelId: Id | null): boolean {
  return levelId !== null && getRank(map, levelId) === 0;
}

/** Gives the levels that a learning outcome can get, from low to high. */
export function listOutcomeLevels(map: SkillsMap): Level[] {
  return map.levels.filter(({ id }) => !isLowestLevel(map, id));
}

/** Adds a learning outcome at the end of a skill, without rows. By default it has no level. */
export function addOutcome(
  map: SkillsMap,
  skillId: Id,
  { id, ...input }: { id: Id } & Partial<OutcomeFields>,
): OperationResult {
  const skill = findItem(map.skills, skillId, 'skill');
  assertNewId(map, id);
  if (skill.outcomes.length >= limits.outcomesPerSkill) return fail('too-many');
  const checked = checkFields(outcomeFields, { title: '', levelId: null, ...input });
  if (!checked.ok) return checked;
  if (isLowestLevel(map, checked.fields.levelId)) return fail('lowest-level', 'levelId');
  const outcomes = [...skill.outcomes, { id, ...checked.fields, rows: [] }];
  return succeed(replaceSkill(map, { ...skill, outcomes }));
}

/**
 * Changes the title, the level or both. An outcome that ended up on the lowest level can stay there,
 * so that its title can change.
 */
export function updateOutcome(
  map: SkillsMap,
  outcomeId: Id,
  changes: Partial<OutcomeFields>,
): OperationResult {
  const outcome = findOutcome(map, outcomeId);
  const checked = checkFields(outcomeFields, { ...outcome, ...changes });
  if (!checked.ok) return checked;
  const { levelId } = checked.fields;
  if (isLowestLevel(map, levelId) && levelId !== outcome.levelId) {
    return fail('lowest-level', 'levelId');
  }
  return succeed(replaceOutcome(map, { ...outcome, ...checked.fields }));
}

/**
 * Counts the rows with something to see, which go with a learning outcome in `removeOutcome`.
 *
 * @throws when the learning outcome does not exist
 */
export function countFilledRows(map: SkillsMap, outcomeId: Id): number {
  return findOutcome(map, outcomeId).rows.filter((row) => hasVisibleText(formatRow(row))).length;
}

/** Removes a learning outcome with its rows. */
export function removeOutcome(map: SkillsMap, outcomeId: Id): OperationResult {
  const skill = findSkillOfOutcome(map, outcomeId);
  return succeed(replaceSkill(map, { ...skill, outcomes: withoutItem(skill.outcomes, outcomeId) }));
}

/** Adds a row at the end of a learning outcome. Texts that are not given are empty. */
export function addRow(
  map: SkillsMap,
  outcomeId: Id,
  { id, ...input }: { id: Id; type: RowFields['type'] } & Partial<RowFields>,
): OperationResult {
  const outcome = findOutcome(map, outcomeId);
  assertNewId(map, id);
  if (outcome.rows.length >= limits.rowsPerOutcome) return fail('too-many');
  const checked = checkFields(rowFields, {
    verb: '',
    object: '',
    preposition: '',
    context: '',
    verbParticle: '',
    requirement: '',
    ...input,
  });
  if (!checked.ok) return checked;
  return succeed(
    replaceOutcome(map, { ...outcome, rows: [...outcome.rows, { id, ...checked.fields }] }),
  );
}

/** Changes the type or some of the texts of a row. */
export function updateRow(map: SkillsMap, rowId: Id, changes: Partial<RowFields>): OperationResult {
  const outcome = findOutcomeOfRow(map, rowId);
  const row = findItem(outcome.rows, rowId, 'row');
  const checked = checkFields(rowFields, { ...row, ...changes });
  if (!checked.ok) return checked;
  const rows = replaceItem(outcome.rows, { ...row, ...checked.fields });
  return succeed(replaceOutcome(map, { ...outcome, rows }));
}

/** Removes a row from its learning outcome. */
export function removeRow(map: SkillsMap, rowId: Id): OperationResult {
  const outcome = findOutcomeOfRow(map, rowId);
  return succeed(replaceOutcome(map, { ...outcome, rows: withoutItem(outcome.rows, rowId) }));
}
