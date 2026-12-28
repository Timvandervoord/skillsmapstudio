import { limits } from './limits';
import { migrateDocument, migrations } from './migrations';
import {
  currentVersion,
  formatVersionSchema,
  type Id,
  schemaErrorCodes,
  type SchemaErrorCode,
  type SkillsMap,
  skillsMapSchema,
} from './schema';

export type ParseErrorCode =
  | 'too-large'
  | 'invalid-json'
  | 'wrong-format'
  | 'invalid-version'
  | 'newer-version'
  | 'unsupported-version'
  | SchemaErrorCode
  | 'duplicate-id'
  | 'unknown-level'
  | 'unknown-skill';

/** Where something is, such as `['skills', 2, 'name']`. */
export type DocumentPath = (string | number)[];

/** Never contains text from the file, except ids in the path that are known to be UUIDs. */
export interface ParseError {
  code: ParseErrorCode;
  path: DocumentPath;
}

/**
 * - `newer-minor-version`: a newer app made the file, and saving gives it the version of this app.
 * - `unknown-fields`: the file has fields that this app does not know and that are now gone.
 */
export type ParseWarning = 'newer-minor-version' | 'unknown-fields';

export type ParseResult =
  { ok: true; map: SkillsMap; warnings: ParseWarning[] } | { ok: false; error: ParseError };

function fail(code: ParseErrorCode, path: DocumentPath = []): { ok: false; error: ParseError } {
  return { ok: false, error: { code, path } };
}

function isTooLarge(text: string): boolean {
  // A character takes at least one byte, so a text with too many does not have to be encoded.
  return text.length > limits.fileBytes || countBytes(text) > limits.fileBytes;
}

function countBytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

function parseJson(text: string): { value: unknown } | undefined {
  try {
    return { value: JSON.parse(text.replace(/^\ufeff/, '')) };
  } catch {
    return undefined;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Compares with what the schema kept, so that it does not have to know the fields itself. */
function hasUnknownFields(input: unknown, kept: unknown): boolean {
  if (!isObject(input) || !isObject(kept)) return false;
  return (
    Object.keys(input).some((key) => !Object.hasOwn(kept, key)) ||
    Object.keys(kept).some((key) => hasUnknownFields(input[key], kept[key]))
  );
}

/** Gives every id in the document with its place. */
export function* listIds(map: SkillsMap): Generator<{ id: Id; path: DocumentPath }> {
  yield { id: map.id, path: ['id'] };
  for (const [index, { id }] of map.levels.entries()) yield { id, path: ['levels', index, 'id'] };
  for (const [skillIndex, skill] of map.skills.entries()) {
    const skillPath = ['skills', skillIndex];
    yield { id: skill.id, path: [...skillPath, 'id'] };
    for (const [outcomeIndex, outcome] of skill.outcomes.entries()) {
      const outcomePath = [...skillPath, 'outcomes', outcomeIndex];
      yield { id: outcome.id, path: [...outcomePath, 'id'] };
      for (const [index, { id }] of outcome.rows.entries()) {
        yield { id, path: [...outcomePath, 'rows', index, 'id'] };
      }
    }
  }
  for (const [index, { id }] of map.roles.entries()) yield { id, path: ['roles', index, 'id'] };
}

function findDuplicateId(map: SkillsMap): ParseError | undefined {
  const seen = new Set<Id>();
  for (const { id, path } of listIds(map)) {
    if (seen.has(id)) return { code: 'duplicate-id', path };
    seen.add(id);
  }
  return undefined;
}

function findMissingReference(map: SkillsMap): ParseError | undefined {
  const levelIds = new Set(map.levels.map(({ id }) => id));
  const skillIds = new Set(map.skills.map(({ id }) => id));

  for (const [skillIndex, { outcomes }] of map.skills.entries()) {
    for (const [index, { levelId }] of outcomes.entries()) {
      if (levelId !== null && !levelIds.has(levelId)) {
        const path = ['skills', skillIndex, 'outcomes', index, 'levelId'];
        return { code: 'unknown-level', path };
      }
    }
  }
  for (const [index, { ratings }] of map.roles.entries()) {
    for (const [side, levelBySkill] of Object.entries(ratings)) {
      for (const [skillId, levelId] of Object.entries(levelBySkill)) {
        const path = ['roles', index, 'ratings', side, skillId];
        if (!skillIds.has(skillId)) return { code: 'unknown-skill', path };
        if (!levelIds.has(levelId)) return { code: 'unknown-level', path };
      }
    }
  }
  return undefined;
}

/**
 * Turns the text of a file into a document. Every document from outside goes through here, also from
 * the storage of the browser. Never throws, whatever the text is.
 *
 * Unknown fields are left out, and the document always gets the current version. When a key occurs
 * twice in an object, the last value counts, as always in JavaScript.
 *
 * The maximum size also applies to the document as `serialiseSkillsMap` writes it. A compact file
 * can therefore be too large although it is smaller itself: after saving, it would not open again.
 */
export function parseSkillsMap(text: string): ParseResult {
  if (isTooLarge(text)) return fail('too-large');

  const json = parseJson(text);
  if (!json) return fail('invalid-json');

  const input = json.value;
  if (!isObject(input) || Array.isArray(input)) return fail('wrong-format');
  if (input.format !== 'skills-map') return fail('wrong-format', ['format']);

  const version = formatVersionSchema.safeParse(input.formatVersion);
  if (!version.success) return fail('invalid-version', ['formatVersion']);
  if (version.data.major > currentVersion.major) return fail('newer-version', ['formatVersion']);
  const document = migrateDocument(input, version.data, currentVersion, migrations);
  if (!document) return fail('unsupported-version', ['formatVersion']);

  const result = skillsMapSchema.safeParse(document);
  if (!result.success) {
    const issue = result.error.issues[0];
    return fail(
      schemaErrorCodes.find((code) => code === issue?.message) ?? 'invalid-value',
      issue?.path.filter((key) => typeof key !== 'symbol'),
    );
  }

  const error = findDuplicateId(result.data) ?? findMissingReference(result.data);
  if (error) return { ok: false, error };

  const map: SkillsMap = { ...result.data, formatVersion: { ...currentVersion } };
  if (measureSkillsMap(map) > limits.fileBytes) return fail('too-large');

  const warnings: ParseWarning[] = [];
  if (result.data.formatVersion.minor > currentVersion.minor) warnings.push('newer-minor-version');
  if (hasUnknownFields(document, result.data)) warnings.push('unknown-fields');
  return { ok: true, map, warnings };
}

/**
 * Gives the text of a file, from which `parseSkillsMap` makes the same document again.
 *
 * Does not check anything. A document that breaks a limit also gives a text, but `parseSkillsMap`
 * refuses it. Mind the size of the whole: a document can be larger than `limits.fileBytes` while
 * every list and text in it is within its own limit. The caller has to prevent that, with
 * `measureSkillsMap`.
 */
export function serialiseSkillsMap(map: SkillsMap): string {
  return JSON.stringify(map, null, 2);
}

/** Gives the size in bytes of the file that `serialiseSkillsMap` makes, for `limits.fileBytes`. */
export function measureSkillsMap(map: SkillsMap): number {
  return countBytes(serialiseSkillsMap(map));
}
