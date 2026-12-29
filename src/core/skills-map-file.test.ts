import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './fixtures/skills-map-1.0.json?raw';
import { limits } from './limits';
import type { LearningOutcome, OutcomeRow, Role, Skill, SkillsMap } from './schema';
import { createId, createSkillsMap } from './skills-map';
import { measureSkillsMap, parseSkillsMap, serialiseSkillsMap } from './skills-map-file';

type Path = (string | number)[];

const missing = Symbol('missing');

/** Returns a copy of JSON data with another value, or none, at one place. */
function replaceAt(data: unknown, [key, ...rest]: Path, value: unknown): unknown {
  if (key === undefined) return value;
  if (typeof data !== 'object' || data === null) throw new Error(`Nothing at ${key}`);
  const entries = new Map<string, unknown>(Object.entries(data));
  const next = replaceAt(entries.get(String(key)), rest, value);
  if (next === missing) entries.delete(String(key));
  else entries.set(String(key), next);
  return Array.isArray(data) ? [...entries.values()] : Object.fromEntries(entries);
}

function createRow(): OutcomeRow {
  return {
    id: createId(),
    type: 'skill',
    verb: '',
    object: '',
    preposition: '',
    context: '',
    verbParticle: '',
    requirement: '',
  };
}

function createOutcome(): LearningOutcome {
  return { id: createId(), title: '', levelId: null, rows: [] };
}

function createSkill(): Skill {
  return { id: createId(), name: 'Pruning', description: '', outcomes: [] };
}

function createRole(): Role {
  return {
    id: createId(),
    name: 'Gardener',
    description: '',
    ratings: { current: {}, desired: {} },
  };
}

function repeat<T>(count: number, create: () => T): T[] {
  return Array.from({ length: count }, create);
}

const mapId = createId();
const low = createId();
const high = createId();
const skill: Skill = {
  ...createSkill(),
  outcomes: [{ ...createOutcome(), levelId: high, rows: [createRow()] }],
};
const role: Role = {
  ...createRole(),
  ratings: { current: { [skill.id]: low }, desired: { [skill.id]: high } },
};
const example: SkillsMap = {
  ...createSkillsMap({
    id: mapId,
    now: '2026-03-01T09:00:00.000Z',
    levels: [
      { id: low, name: 'Low' },
      { id: high, name: 'High' },
    ],
  }),
  title: 'Garden',
  skills: [skill],
  roles: [role],
};

const row: Path = ['skills', 0, 'outcomes', 0, 'rows', 0];

const textFields: { path: Path; maximum: number }[] = [
  { path: ['title'], maximum: 200 },
  { path: ['levels', 0, 'name'], maximum: 200 },
  { path: ['skills', 0, 'name'], maximum: 200 },
  { path: ['skills', 0, 'outcomes', 0, 'title'], maximum: 200 },
  { path: ['roles', 0, 'name'], maximum: 200 },
  { path: ['description'], maximum: 5000 },
  { path: ['levels', 0, 'taskDescription'], maximum: 5000 },
  { path: ['levels', 0, 'personDescription'], maximum: 5000 },
  { path: ['skills', 0, 'description'], maximum: 5000 },
  { path: [...row, 'verb'], maximum: 5000 },
  { path: [...row, 'object'], maximum: 5000 },
  { path: [...row, 'preposition'], maximum: 5000 },
  { path: [...row, 'context'], maximum: 5000 },
  { path: [...row, 'verbParticle'], maximum: 5000 },
  { path: [...row, 'requirement'], maximum: 5000 },
  { path: ['roles', 0, 'description'], maximum: 5000 },
];

function parse(data: unknown) {
  return parseSkillsMap(JSON.stringify(data));
}

function parseWith(path: Path, value: unknown) {
  return parse(replaceAt(example, path, value));
}

function failure(code: string, path: Path = []) {
  return { ok: false, error: { code, path } };
}

const success = { ok: true, map: example, warnings: [] };

const prototypeBefore = Reflect.ownKeys(Object.prototype);
afterEach(() => {
  expect(Reflect.ownKeys(Object.prototype)).toEqual(prototypeBefore);
});

describe('opening what was saved', () => {
  it('gives the same document', () => {
    expect(parseSkillsMap(serialiseSkillsMap(example))).toEqual(success);
  });

  it.each(textFields)('keeps every kind of text at $path', ({ path }) => {
    const text = ' \r\n\t"\\\u2028\u0000\ud800\r <script>  🌱 e\u0301\n ';
    const map = replaceAt(example, path, text);
    expect(parseSkillsMap(JSON.stringify(map, null, 2))).toEqual({ ...success, map });
  });

  it('keeps a missing rating missing', () => {
    const map = { ...example, roles: [{ ...role, ratings: { current: {}, desired: {} } }] };
    const result = parseSkillsMap(serialiseSkillsMap(map));
    if (!result.ok) throw new Error(result.error.code);
    const ratings = result.map.roles[0]?.ratings;
    expect(Object.keys(ratings?.current ?? { unexpected: '' })).toEqual([]);
    expect(Object.keys(ratings?.desired ?? { unexpected: '' })).toEqual([]);
  });

  it('writes indented JSON', () => {
    expect(serialiseSkillsMap(example)).toContain('\n  "title": "Garden",\n');
  });
});

it('opens the file of version 1.0, now and in every later version', () => {
  expect(parseSkillsMap(fixture)).toEqual({ ok: true, map: JSON.parse(fixture), warnings: [] });
});

describe('size', () => {
  const json = JSON.stringify(example);

  /** Creates a valid mapping of which the saved form has exactly this many bytes. */
  function createMapOfSize(bytes: number): SkillsMap {
    const outcomes = repeat(20, () => ({
      ...createOutcome(),
      rows: repeat(50, () => ({ ...createRow(), context: 'x'.repeat(4500) })),
    }));
    const map = { ...example, skills: [{ ...skill, outcomes }] };
    let remaining = bytes - serialiseSkillsMap(map).length;
    for (const outcome of outcomes) {
      for (const row of outcome.rows) {
        const extra = Math.min(remaining, 500);
        row.context += 'x'.repeat(extra);
        remaining -= extra;
      }
    }
    expect(serialiseSkillsMap(map)).toHaveLength(bytes);
    return map;
  }

  it('accepts a file of exactly 5 MB, but not one byte more', () => {
    const text = json.padEnd(5 * 1024 * 1024);
    expect(parseSkillsMap(text)).toEqual(success);
    expect(parseSkillsMap(`${text} `)).toEqual(failure('too-large'));
  });

  it('counts bytes, not characters', () => {
    const text = JSON.stringify({ ...example, unknown: 'é'.repeat(limits.fileBytes / 2) });
    expect(text.length).toBeLessThan(limits.fileBytes);
    expect(parseSkillsMap(text)).toEqual(failure('too-large'));
  });

  it('applies to the saved form, so that what opens can be opened again after saving', () => {
    const largest = createMapOfSize(limits.fileBytes);
    const compact = JSON.stringify(largest);
    expect(compact.length).toBeLessThan(limits.fileBytes);

    const opened = parseSkillsMap(compact);
    expect(opened).toEqual({ ok: true, map: largest, warnings: [] });
    if (!opened.ok) throw new Error(opened.error.code);
    expect(parseSkillsMap(serialiseSkillsMap(opened.map))).toEqual(opened);
  });

  it('refuses a compact file with a saved form of one byte too many', () => {
    const compact = JSON.stringify(createMapOfSize(limits.fileBytes + 1));
    expect(compact.length).toBeLessThan(limits.fileBytes);
    expect(parseSkillsMap(compact)).toEqual(failure('too-large'));
  });

  it('comes before everything else', () => {
    expect(parseSkillsMap('{'.repeat(limits.fileBytes + 1))).toEqual(failure('too-large'));
  });
});

describe('JSON', () => {
  it.each(['', ' ', '{', '{"format":', "{'format': 1}", 'undefined', '[1,]'])(
    'refuses %j',
    (text) => {
      expect(parseSkillsMap(text)).toEqual(failure('invalid-json'));
    },
  );

  it('accepts one byte order mark at the start', () => {
    const json = JSON.stringify(example);
    expect(parseSkillsMap(`\ufeff${json}`)).toEqual(success);
    expect(parseSkillsMap(`\ufeff\ufeff${json}`)).toEqual(failure('invalid-json'));
    expect(parseSkillsMap(`${json}\ufeff`)).toEqual(failure('invalid-json'));
  });
});

it('uses the last value when a key occurs twice', () => {
  const text = JSON.stringify(example).replace('{', '{"title":"Kitchen",');
  expect(parseSkillsMap(text)).toEqual(success);
});

describe('format', () => {
  it.each([null, true, 1, 'skills-map', [], [example]])(
    'refuses %j instead of an object',
    (data) => {
      expect(parse(data)).toEqual(failure('wrong-format'));
    },
  );

  it.each([missing, null, 'metro-map', 'Skills-Map', ['skills-map']])(
    'refuses format %s',
    (value) => {
      expect(parseWith(['format'], value)).toEqual(failure('wrong-format', ['format']));
    },
  );

  it('does not find a format in the prototype', () => {
    expect(parseSkillsMap('{"__proto__":{"format":"skills-map"}}')).toEqual(
      failure('wrong-format', ['format']),
    );
  });

  it('comes before the version', () => {
    expect(parse({ format: 'other', formatVersion: { major: 9, minor: 0 } })).toEqual(
      failure('wrong-format', ['format']),
    );
  });
});

describe('version', () => {
  it.each([
    missing,
    null,
    '1.0',
    1,
    [1, 0],
    {},
    { major: 1 },
    { major: '1', minor: 0 },
    { major: 1, minor: null },
    { major: -1, minor: 0 },
    { major: 1, minor: -1 },
    { major: 1.5, minor: 0 },
    { major: 1, minor: 0.5 },
    { major: 1e300, minor: 0 },
  ])('refuses the strange version %j', (version) => {
    expect(parseWith(['formatVersion'], version)).toEqual(
      failure('invalid-version', ['formatVersion']),
    );
  });

  it('refuses a number that JavaScript reads as infinite', () => {
    const text = JSON.stringify(example).replace('"major":1', '"major":1e999');
    expect(parseSkillsMap(text)).toEqual(failure('invalid-version', ['formatVersion']));
  });

  it('refuses a newer major version, whatever else is in the file', () => {
    const data = { format: 'skills-map', formatVersion: { major: 2, minor: 0 }, skills: 'other' };
    expect(parse(data)).toEqual(failure('newer-version', ['formatVersion']));
  });

  it('refuses an older version that nothing can convert', () => {
    expect(parseWith(['formatVersion'], { major: 0, minor: 9 })).toEqual(
      failure('unsupported-version', ['formatVersion']),
    );
  });

  it('opens a newer minor version as the current version, always with a warning', () => {
    expect(parseWith(['formatVersion', 'minor'], 7)).toEqual({
      ...success,
      warnings: ['newer-minor-version'],
    });
  });

  it('drops the unknown fields of a newer minor version', () => {
    const data = replaceAt(example, ['skills', 0, 'color'], 'red');
    expect(parse(replaceAt(data, ['formatVersion', 'minor'], 1))).toEqual({
      ...success,
      warnings: ['newer-minor-version', 'unknown-fields'],
    });
  });
});

describe('unknown fields', () => {
  it.each<{ path: Path }>([
    { path: ['extra'] },
    { path: ['constructor'] },
    { path: ['toString'] },
    { path: ['formatVersion', 'patch'] },
    { path: ['levels', 1, 'rank'] },
    { path: ['skills', 0, 'extra'] },
    { path: ['skills', 0, 'outcomes', 0, 'extra'] },
    { path: ['skills', 0, 'outcomes', 0, 'rows', 0, 'extra'] },
    { path: ['roles', 0, 'extra'] },
    { path: ['roles', 0, 'ratings', 'past'] },
  ])('are dropped with a warning at $path', ({ path }) => {
    expect(parseWith(path, { any: ['thing'] })).toEqual({
      ...success,
      warnings: ['unknown-fields'],
    });
  });

  it.each(['{', '"levels":[{', '"skills":[{', '"roles":[{', '"ratings":{'])(
    'include __proto__ after %s',
    (start) => {
      const text = JSON.stringify(example).replace(
        start,
        `${start}"__proto__":{"polluted":true,"title":"no"},`,
      );
      const result = parseSkillsMap(text);
      expect(result).toEqual({ ...success, warnings: ['unknown-fields'] });
      expect({}).not.toHaveProperty('polluted');
    },
  );
});

describe('schema', () => {
  const objects: Path[] = [
    [],
    ['levels', 0],
    ['skills', 0],
    ['skills', 0, 'outcomes', 0],
    ['skills', 0, 'outcomes', 0, 'rows', 0],
    ['roles', 0],
    ['roles', 0, 'ratings'],
  ];

  function getAt(data: unknown, path: Path): object {
    const value = path.reduce<unknown>(
      (current, key) =>
        typeof current === 'object' && current !== null
          ? new Map<string, unknown>(Object.entries(current)).get(String(key))
          : undefined,
      data,
    );
    if (typeof value !== 'object' || value === null) throw new Error('No object here');
    return value;
  }

  const fields = objects.flatMap((path) =>
    Object.keys(getAt(example, path))
      .filter((field) => !field.startsWith('format'))
      .map((field) => ({ path: [...path, field] })),
  );

  it.each(fields)('refuses a missing or wrong value at $path', ({ path }) => {
    const code = ['id', 'levelId'].includes(String(path.at(-1))) ? 'invalid-id' : 'invalid-value';
    for (const value of [missing, 7, true]) {
      expect(parseWith(path, value)).toEqual(failure(code, path));
    }
  });

  it.each(objects.slice(1))('refuses something else than an object at %j', (...path) => {
    for (const value of [null, 'text', []]) {
      const result = parseWith(path, value);
      expect(result.ok ? undefined : result.error.path.slice(0, path.length)).toEqual(path);
    }
  });

  it.each<{ path: Path; value: unknown }>([
    { path: ['createdAt'], value: '' },
    { path: ['createdAt'], value: '2026-03-01' },
    { path: ['createdAt'], value: '2026-02-30T09:00:00.000Z' },
    { path: ['updatedAt'], value: '2026-03-01T09:00:00.000' },
    { path: ['updatedAt'], value: '2026-03-01T09:00:00.000+01:00' },
    { path: ['createdAt'], value: '2026-03-01T09:00:00Z' },
    { path: ['createdAt'], value: '2026-03-01T09:00:00.0000Z' },
    { path: ['updatedAt'], value: '2026-03-01T09:00:00.00Z' },
    { path: ['updatedAt'], value: `2026-03-01T09:00:00.${'0'.repeat(1000)}Z` },
    { path: ['skills', 0, 'outcomes', 0, 'rows', 0, 'type'], value: 'attitude' },
    { path: ['skills', 0, 'outcomes', 0, 'rows', 0, 'type'], value: 'constructor' },
    { path: ['roles', 0, 'ratings', 'current'], value: [] },
    { path: ['roles', 0, 'ratings', 'desired'], value: null },
  ])('refuses $value at $path', ({ path, value }) => {
    expect(parseWith(path, value)).toEqual(failure('invalid-value', path));
  });

  it.each<{ path: Path }>([
    { path: ['id'] },
    { path: ['levels', 0, 'id'] },
    { path: ['skills', 0, 'id'] },
    { path: ['skills', 0, 'outcomes', 0, 'id'] },
    { path: ['skills', 0, 'outcomes', 0, 'levelId'] },
    { path: ['skills', 0, 'outcomes', 0, 'rows', 0, 'id'] },
    { path: ['roles', 0, 'id'] },
    { path: ['roles', 0, 'ratings', 'current', skill.id] },
    { path: ['roles', 0, 'ratings', 'desired', skill.id] },
  ])('refuses an id that is not a UUID v4 at $path', ({ path }) => {
    for (const id of [
      '',
      '__proto__',
      'constructor',
      `${mapId} `,
      `{${mapId}}`,
      '00000000-0000-0000-0000-000000000000',
      '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
    ]) {
      expect(parseWith(path, id)).toEqual(failure('invalid-id', path));
    }
  });

  it.each(['__proto__', 'constructor', 'toString', '', '0', 'Some Name'])(
    'refuses the key %j in ratings, without repeating it',
    (key) => {
      for (const side of ['current', 'desired']) {
        const text = JSON.stringify(example).replace(
          `"${side}":{`,
          `"${side}":{${JSON.stringify(key)}:"${low}",`,
        );
        expect(parseSkillsMap(text)).toEqual(failure('invalid-id', ['roles', 0, 'ratings', side]));
      }
    },
  );

  it.each<{ path: Path }>([
    { path: ['levels', 0, 'name'] },
    { path: ['skills', 0, 'name'] },
    { path: ['roles', 0, 'name'] },
  ])('requires a name at $path', ({ path }) => {
    for (const name of ['', ' ', '\t\n\u00a0', '\u200b', '\u2060 \u00ad']) {
      expect(parseWith(path, name)).toEqual(failure('blank-name', path));
    }
    const map = replaceAt(example, path, ' x ');
    expect(parse(map)).toEqual({ ...success, map });
  });

  it.each<{ path: Path }>([{ path: ['title'] }, { path: ['skills', 0, 'outcomes', 0, 'title'] }])(
    'does not require a title at $path',
    ({ path }) => {
      for (const title of ['', '\u200b']) expect(parseWith(path, title).ok).toBe(true);
    },
  );
});

describe('limits', () => {
  it.each(textFields)('allows $maximum characters at $path', ({ path, maximum }) => {
    expect(parseWith(path, 'x'.repeat(maximum)).ok).toBe(true);
    expect(parseWith(path, 'x'.repeat(maximum + 1))).toEqual(failure('text-too-long', path));
    // One emoji counts as two, like maxlength does.
    expect(parseWith(path, '🌱'.repeat(maximum / 2)).ok).toBe(true);
    expect(parseWith(path, `${'🌱'.repeat(maximum / 2)}x`)).toEqual(failure('text-too-long', path));
  });

  function createLevels(count: number) {
    return [
      ...example.levels,
      ...repeat(count, () => ({
        id: createId(),
        name: 'Level',
        taskDescription: '',
        personDescription: '',
      })),
    ].slice(0, count);
  }

  it.each<{ path: Path; maximum: number; create: (count: number) => unknown[] }>([
    { path: ['levels'], maximum: 11, create: createLevels },
    {
      path: ['skills'],
      maximum: 200,
      create: (count) => [skill, ...repeat(count - 1, createSkill)],
    },
    { path: ['roles'], maximum: 100, create: (count) => repeat(count, createRole) },
    {
      path: ['skills', 0, 'outcomes'],
      maximum: 50,
      create: (count) => repeat(count, createOutcome),
    },
    {
      path: ['skills', 0, 'outcomes', 0, 'rows'],
      maximum: 50,
      create: (count) => repeat(count, createRow),
    },
  ])('allows $maximum items at $path', ({ path, maximum, create }) => {
    expect(parseWith(path, create(maximum)).ok).toBe(true);
    expect(parseWith(path, create(maximum + 1))).toEqual(failure('too-many', path));
  });

  it('requires two levels', () => {
    const data = { ...example, skills: [], roles: [] };
    expect(parse({ ...data, levels: createLevels(2) }).ok).toBe(true);
    expect(parse({ ...data, levels: createLevels(1) })).toEqual(failure('too-few', ['levels']));
    expect(parse({ ...data, levels: [] })).toEqual(failure('too-few', ['levels']));
  });

  it('allows a rating for every skill, and no more', () => {
    const skills = repeat(200, createSkill);
    const rate = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, low]));
    const ids = skills.map(({ id }) => id);
    const data = { ...example, skills };
    const path = ['roles', 0, 'ratings'];
    expect(parse(replaceAt(data, path, { current: rate(ids), desired: {} })).ok).toBe(true);
    const tooMany = { current: rate([...ids, createId()]), desired: {} };
    expect(parse(replaceAt(data, path, tooMany))).toEqual(
      failure('too-many', [...path, 'current']),
    );
  });
});

describe('references', () => {
  it.each<{ path: Path; id: string }>([
    { path: ['levels', 1, 'id'], id: low },
    { path: ['skills', 0, 'id'], id: mapId },
    { path: ['skills', 0, 'id'], id: high },
    { path: ['skills', 0, 'outcomes', 0, 'id'], id: skill.id },
    { path: ['skills', 0, 'outcomes', 0, 'rows', 0, 'id'], id: skill.outcomes[0]?.id ?? '' },
    { path: ['roles', 0, 'id'], id: skill.id },
  ])('refuses the same id twice, at $path', ({ path, id }) => {
    expect(parseWith(path, id)).toEqual(failure('duplicate-id', path));
  });

  it('refuses the same id in two skills', () => {
    const data = { ...example, skills: [skill, { ...createSkill(), id: skill.id }] };
    expect(parse(data)).toEqual(failure('duplicate-id', ['skills', 1, 'id']));
  });

  it.each<{ path: Path }>([
    { path: ['skills', 0, 'outcomes', 0, 'levelId'] },
    { path: ['roles', 0, 'ratings', 'current', skill.id] },
    { path: ['roles', 0, 'ratings', 'desired', skill.id] },
  ])('refuses a level that does not exist at $path', ({ path }) => {
    // The id of a skill exists, but is not a level.
    for (const id of [createId(), skill.id]) {
      expect(parseWith(path, id)).toEqual(failure('unknown-level', path));
    }
  });

  it.each(['current', 'desired'])(
    'refuses a rating in %s for a skill that does not exist',
    (side) => {
      for (const id of [createId(), low]) {
        const path = ['roles', 0, 'ratings', side, id];
        expect(parseWith(path, low)).toEqual(failure('unknown-skill', path));
      }
    },
  );

  it('allows a learning outcome at the lowest level', () => {
    expect(parseWith(['skills', 0, 'outcomes', 0, 'levelId'], low).ok).toBe(true);
  });
});

describe('hostile files', () => {
  const depth = 2_000_000;
  const nested = [
    '['.repeat(depth) + ']'.repeat(depth),
    '{"a":'.repeat(depth / 4) + '1' + '}'.repeat(depth / 4),
  ];

  it.each(nested)('survives extreme nesting', { timeout: 30_000 }, (deep) => {
    expect(parseSkillsMap(deep).ok).toBe(false);
    const json = JSON.stringify(example);
    for (const place of ['"extra":', '"title":', '"skills":', '"formatVersion":']) {
      expect(() => parseSkillsMap(json.replace('{', `{${place}${deep},`))).not.toThrow();
      expect(() => parseSkillsMap(json.replace(/\}$/, `,${place}${deep}}`))).not.toThrow();
    }
  });

  it('refuses a file full of errors', { timeout: 30_000 }, () => {
    const rows = repeat(50, () => ({}));
    const outcomes = repeat(50, () => ({ rows }));
    const badRatings = Object.fromEntries(repeat(100_000, createId).map((id) => [id, 0]));
    expect(
      parseWith(
        ['skills'],
        repeat(200, () => ({ outcomes })),
      ).ok,
    ).toBe(false);
    expect(
      parseWith(
        ['skills'],
        repeat(1_000_000, () => 0),
      ).ok,
    ).toBe(false);
    expect(parseWith(['roles', 0, 'ratings', 'current'], badRatings).ok).toBe(false);
  });
});

describe('a file of an older version', () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.doUnmock('./migrations');
  });

  it('is converted first, and then checked like any other', async () => {
    vi.doMock('./migrations', async (importOriginal) => ({
      ...(await importOriginal<typeof import('./migrations')>()),
      migrations: [
        {
          from: { major: 0, minor: 9 },
          to: { major: 1, minor: 0 },
          migrate: ({ name, ...rest }: Record<string, unknown>) => ({ ...rest, title: name }),
        },
      ],
    }));
    const file = await import('./skills-map-file');
    const { title, ...rest } = example;
    const old = { ...rest, formatVersion: { major: 0, minor: 9 } };
    expect(file.parseSkillsMap(JSON.stringify({ ...old, name: title }))).toEqual(success);
    expect(file.parseSkillsMap(JSON.stringify(old))).toEqual(failure('invalid-value', ['title']));
  });
});

it('never generates code, which the Content Security Policy forbids', async () => {
  vi.resetModules();
  const generate = vi.fn();
  vi.stubGlobal('Function', generate);
  try {
    const file = await import('./skills-map-file');
    expect(file.parseSkillsMap(fixture).ok).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
  expect(generate).not.toHaveBeenCalled();
});

describe('measureSkillsMap', () => {
  it('gives the size in UTF-8 of the text that is saved', () => {
    const small = createSkillsMap({ id: mapId, now: '2026-03-01T09:00:00.000Z', levels: [] });
    const size = new TextEncoder().encode(serialiseSkillsMap(small)).length;
    expect(measureSkillsMap(small)).toBe(size);
    expect(measureSkillsMap({ ...small, title: 'é語👍' })).toBe(size + 2 + 3 + 4);
  });
});
