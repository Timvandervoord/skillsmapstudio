import { z } from 'zod';
import { limits } from './limits';
import { hasVisibleText } from './visible-text';

// Zod is faster when it generates code, but the Content Security Policy forbids that and the browser
// reports even an attempt. This has to come before the first schema.
z.config({ jitless: true });

/** The version that this app writes. Another format needs a new version and a migration. */
export const currentVersion = { major: 1, minor: 0 } as const;

/** What can be wrong with a value. The schema uses these codes as the message of an issue. */
export const schemaErrorCodes = [
  'invalid-value',
  'invalid-id',
  'blank-name',
  'text-too-long',
  'too-few',
  'too-many',
] as const;

export type SchemaErrorCode = (typeof schemaErrorCodes)[number];

// Not max(): Zod counts code points, `maxlength` in the browser UTF-16 code units.
function textUpTo(maximum: number) {
  return z.string().refine((text) => text.length <= maximum, code('text-too-long'));
}

function code(value: SchemaErrorCode): SchemaErrorCode {
  return value;
}

/**
 * A list that stops at the first wrong item. z.array() collects every error, and a hostile file can
 * contain so many that the browser runs out of stack or memory.
 */
function listOf<Item>(item: z.ZodType<Item>, maximum: number, minimum = 0) {
  return z.unknown().transform((value, context): Item[] => {
    const fail = (message: string, path: PropertyKey[] = []) => {
      context.issues.push({ code: 'custom', message, path, input: value });
      return z.NEVER;
    };
    if (!Array.isArray(value)) return fail(code('invalid-value'));
    if (value.length < minimum) return fail(code('too-few'));
    if (value.length > maximum) return fail(code('too-many'));

    const items: Item[] = [];
    for (const [index, entry] of value.entries()) {
      const result = item.safeParse(entry);
      if (!result.success) {
        const issue = result.error.issues[0];
        return fail(issue?.message ?? code('invalid-value'), [index, ...(issue?.path ?? [])]);
      }
      items.push(result.data);
    }
    return items;
  });
}

const name = textUpTo(limits.nameLength).refine(hasVisibleText, code('blank-name'));
const title = textUpTo(limits.nameLength);
const text = textUpTo(limits.textLength);
const id = z.uuidv4(code('invalid-id'));

/** The form of `Date.toISOString`, so that every time has the same length. */
const time = z.iso.datetime({ precision: 3 });

/** Tells whether a value can be an id: a UUID v4. */
export function isId(value: unknown): value is Id {
  return id.safeParse(value).success;
}

/** For each skill the level. A skill without a rating is absent, which is not the same as rank 0. */
const ratings = z
  .unknown()
  // z.record() silently skips the key __proto__ and would repeat other wrong keys in the error.
  .superRefine((value, context) => {
    if (typeof value !== 'object' || value === null) return;
    const keys = Object.keys(value);
    if (keys.length > limits.skills) context.addIssue(code('too-many'));
    else if (!keys.every(isId)) context.addIssue(code('invalid-id'));
  })
  .pipe(z.record(id, id));

export const levelSchema = z.object({
  id,
  name,
  taskDescription: text,
  personDescription: text,
});

export const outcomeRowSchema = z.object({
  id,
  type: z.enum(['responsibility', 'skill', 'knowledge']),
  verb: text,
  object: text,
  preposition: text,
  context: text,
  /** The loose part of a separable verb, such as "op" in the Dutch "haalt op". */
  verbParticle: text,
  requirement: text,
});

export const learningOutcomeSchema = z.object({
  id,
  title,
  levelId: id.nullable(),
  rows: listOf(outcomeRowSchema, limits.rowsPerOutcome),
});

export const skillSchema = z.object({
  id,
  name,
  description: text,
  outcomes: listOf(learningOutcomeSchema, limits.outcomesPerSkill),
});

export const roleSchema = z.object({
  id,
  name,
  description: text,
  ratings: z.object({ current: ratings, desired: ratings }),
});

/** Checks the version of any file, also one that is newer or older than this app. */
export const formatVersionSchema = z.object({
  major: z.int().nonnegative(),
  minor: z.int().nonnegative(),
});

/**
 * The shape of a document of the current version. The types below follow from it. What it cannot
 * check, unique ids and references, is up to `parseSkillsMap`.
 */
export const skillsMapSchema = z.object({
  format: z.literal('skills-map'),
  formatVersion: formatVersionSchema.extend({ major: z.literal(currentVersion.major) }),
  id,
  title,
  description: text,
  createdAt: time,
  updatedAt: time,
  /** From low to high. The rank of a level is its position, and is never stored. */
  levels: listOf(levelSchema, limits.levels, limits.minimumLevels),
  /** In the order of the axes of the radar chart. */
  skills: listOf(skillSchema, limits.skills),
  roles: listOf(roleSchema, limits.roles),
});

export type Id = z.infer<typeof id>;
export type FormatVersion = z.infer<typeof formatVersionSchema>;
export type SkillsMap = z.infer<typeof skillsMapSchema>;
export type Level = z.infer<typeof levelSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type LearningOutcome = z.infer<typeof learningOutcomeSchema>;
export type OutcomeRow = z.infer<typeof outcomeRowSchema>;
export type Role = z.infer<typeof roleSchema>;
