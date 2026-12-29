import { beforeEach, describe, expect, it } from 'vitest';
import { bakery, deepFreeze, ids, open } from '../core/fixtures/bakery';
import { createScale, levelId } from '../core/fixtures/scale';
import { addLevel, moveLevel, removeLevel } from '../core/level-operations';
import type { OperationResult } from '../core/operation';
import { setRating } from '../core/role-operations';
import type { SkillsMap } from '../core/schema';
import { Conversation } from './conversation.svelte';
import { findQuestion, hold } from './fixtures/fake-platform';
import { LevelChanges } from './level-changes';
import { OpenDocument } from './open-document.svelte';

let document: OpenDocument;
let conversation: Conversation;
let changes: LevelChanges;

/** Nothing uses the extra level, between `some` and `all`. */
const withExtra = deepFreeze(open(addLevel(bakery, { id: ids.unused, name: 'Extra' }, 2)));
const withoutRoles = deepFreeze({ ...bakery, roles: [] });

beforeEach(() => {
  document = new OpenDocument(() => {});
  document.replace(withExtra, 'saved');
  conversation = new Conversation();
  changes = new LevelChanges(document, conversation);
});

function change(operation: (map: SkillsMap) => OperationResult): void {
  expect(document.change(operation)).toEqual({ ok: true });
}

const listLevelIds = () => document.map?.levels.map(({ id }) => id);

function expectOneStep(original: SkillsMap): void {
  document.undo();
  expect(document.map).toEqual(original);
  expect(document.canUndo).toBe(false);
}

describe('moving', () => {
  it('happens at once when no rating or learning outcome gets another rank', async () => {
    const empty = { ...withExtra, skills: [], roles: [] };
    document.replace(empty, 'saved');
    const moving = changes.moveLevel(ids.none, 3);
    expect(conversation.question).toBeUndefined();
    expect(listLevelIds()).toEqual([ids.some, ids.unused, ids.all, ids.none]);
    expect(await moving).toBe('changed');
    expectOneStep(empty);
  });

  it('asks first with the numbers, and is one step', async () => {
    const moving = changes.moveLevel(ids.none, 1);
    const question = await findQuestion(conversation, 'move-level');
    expect(question).toMatchObject({
      moves: [
        { name: 'None', from: 0, to: 1 },
        { name: 'Some', from: 1, to: 0 },
      ],
      use: { ratings: 4, outcomes: 2 },
      newOnLowest: 2,
    });
    expect(document.map).toBe(withExtra);
    question.answer('move');
    expect(await moving).toBe('changed');
    expect(conversation.isBusy).toBe(false);
    expect(listLevelIds()).toEqual([ids.some, ids.none, ids.unused, ids.all]);
    expectOneStep(withExtra);
  });

  it('asks also when nothing ends up on the lowest level', async () => {
    const moving = changes.moveLevel(ids.all, 2);
    const question = await findQuestion(conversation, 'move-level');
    expect(question).toMatchObject({ use: { ratings: 1, outcomes: 1 }, newOnLowest: 0 });
    question.answer('cancel');
    expect(await moving).toBe('kept');
    expect(document.map).toBe(withExtra);
    expect(document.canUndo).toBe(false);
  });

  it.each([
    [
      ids.none,
      2,
      [
        ['None', 0, 2],
        ['Some', 1, 0],
        ['Extra', 2, 1],
      ],
    ],
    [
      ids.all,
      0,
      [
        ['All', 3, 0],
        ['None', 0, 1],
        ['Some', 1, 2],
        ['Extra', 2, 3],
      ],
    ],
  ])(
    'lists every level with another rank, first the one that moves: %s',
    async (id, to, expected) => {
      const moving = changes.moveLevel(id, to);
      const question = await findQuestion(conversation, 'move-level');
      expect(question.moves.map((move) => [move.name, move.from, move.to])).toEqual(expected);
      question.answer('cancel');
      await moving;
    },
  );

  it('does nothing when the level is there already', async () => {
    expect(await changes.moveLevel(ids.none, 0)).toBe('kept');
    expect(document.canUndo).toBe(false);
  });

  it.each([
    ['level', ids.none],
    ['rank', ids.unused],
  ])('does nothing when the %s is gone after the question', async (_, removedId) => {
    const moving = changes.moveLevel(ids.none, 3);
    const question = await findQuestion(conversation, 'move-level');
    change((map) => removeLevel(map, removedId, ids.some));
    const { map } = document;
    question.answer('move');
    expect(await moving).toBe('kept');
    expect(document.map).toBe(map);
  });
});

describe('removing', () => {
  it('happens at once when nothing changes for learning outcomes', async () => {
    const removing = changes.removeLevel(ids.unused);
    expect(conversation.question).toBeUndefined();
    expect(listLevelIds()).toEqual([ids.none, ids.some, ids.all]);
    expect(await removing).toBe('changed');
    expectOneStep(withExtra);
  });

  it('asks for a replacement when the level is in use, and is one step', async () => {
    const removing = changes.removeLevel(ids.some);
    const question = await findQuestion(conversation, 'replace-level');
    const [none, , extra, all] = withExtra.levels;
    expect(question).toMatchObject({
      name: 'Some',
      isLowest: false,
      use: { ratings: 3, outcomes: 2 },
      replacements: [
        { level: none, rank: 0, newOnLowest: 2 },
        { level: extra, rank: 2, newOnLowest: 0 },
        { level: all, rank: 3, newOnLowest: 0 },
      ],
    });
    expect(document.map).toBe(withExtra);
    question.answer({ replacementId: ids.all });
    expect(await removing).toBe('changed');
    expect(document.map).toEqual({
      ...open(removeLevel(withExtra, ids.some, ids.all)),
      updatedAt: document.map?.updatedAt,
    });
    expectOneStep(withExtra);
  });

  it('counts what moves down when the lowest level is replaced', async () => {
    const removing = changes.removeLevel(ids.none);
    const question = await findQuestion(conversation, 'replace-level');
    expect(question.replacements.map(({ newOnLowest }) => newOnLowest)).toEqual([2, 2, 2]);
    question.answer('cancel');
    expect(await removing).toBe('kept');
    expect(document.map).toBe(withExtra);
  });

  it('tells that the level above it becomes the lowest, also with a replacement above that', async () => {
    // Nothing goes to the level above it, and still the learning outcome there ends up lowest.
    const scale = createScale(3, [{ current: 0, desired: null, outcomes: [['Bakes', 1]] }]);
    document.replace(scale, 'saved');
    const removing = changes.removeLevel(levelId(0));
    const question = await findQuestion(conversation, 'replace-level');
    expect(question).toMatchObject({ isLowest: true, use: { ratings: 1, outcomes: 0 } });
    expect(question.replacements).toMatchObject([
      { rank: 1, newOnLowest: 1 },
      { rank: 2, newOnLowest: 1 },
    ]);
    question.answer({ replacementId: levelId(2) });
    expect(await removing).toBe('changed');
    expect(listLevelIds()).toEqual([levelId(1), levelId(2)]);
    expectOneStep(scale);
  });

  it('asks without a replacement when only the lowest level becomes another one', async () => {
    document.replace(withoutRoles, 'saved');
    const removing = changes.removeLevel(ids.none);
    const question = await findQuestion(conversation, 'remove-level');
    expect(question).toMatchObject({ name: 'None', newOnLowest: 2 });
    question.answer('remove');
    expect(await removing).toBe('changed');
    expect(listLevelIds()).toEqual([ids.some, ids.all]);
    expectOneStep(withoutRoles);
  });

  it('explains without a question that two levels have to stay', async () => {
    const twoLevels = open(removeLevel(bakery, ids.some, ids.all));
    document.replace(twoLevels, 'saved');
    for (const { id } of twoLevels.levels) {
      expect(await changes.removeLevel(id)).toEqual({ ok: false, error: { code: 'too-few' } });
    }
    expect(conversation.question).toBeUndefined();
    expect(document.map).toBe(twoLevels);
  });

  it.each([
    ['level', ids.some],
    ['replacement', ids.all],
  ])('does nothing when the %s is gone after the question', async (_, removedId) => {
    const removing = changes.removeLevel(ids.some);
    const question = await findQuestion(conversation, 'replace-level');
    change((map) => removeLevel(map, removedId, ids.none));
    const { map } = document;
    question.answer({ replacementId: ids.all });
    expect(await removing).toBe('kept');
    expect(document.map).toBe(map);
  });

  it('passes on why the change was refused after the question', async () => {
    document.replace({ ...bakery, roles: bakery.roles.slice(1) }, 'saved');
    const removing = changes.removeLevel(ids.none);
    const question = await findQuestion(conversation, 'remove-level');
    const place = { roleId: ids.seller, skillId: ids.baking, side: 'current' } as const;
    change((map) => setRating(map, place, ids.none));
    const { map } = document;
    question.answer('remove');
    expect(await removing).toEqual({ ok: false, error: { code: 'level-in-use' } });
    expect(document.map).toBe(map);
  });
});

it('tells that it cannot ask while another action runs, and works after that', async () => {
  const saving = hold<undefined>();
  const action = conversation.run(() => saving.promise);
  expect(await changes.moveLevel(ids.none, 1)).toBe('busy');
  expect(await changes.removeLevel(ids.some)).toBe('busy');
  expect(conversation.question).toBeUndefined();
  expect(document.map).toBe(withExtra);
  expect(await changes.removeLevel(ids.unused)).toBe('changed');

  saving.release(undefined);
  await action;
  const moving = changes.moveLevel(ids.none, 1);
  (await findQuestion(conversation, 'move-level')).answer('move');
  expect(await moving).toBe('changed');
});

it('changes nothing for a level that does not exist, or without a document', async () => {
  change((map) => removeLevel(map, ids.unused));
  expect(await changes.moveLevel(ids.unused, 0)).toBe('kept');
  expect(await changes.removeLevel(ids.unused)).toBe('kept');
  changes = new LevelChanges(new OpenDocument(() => {}), conversation);
  expect(await changes.moveLevel(ids.none, 1)).toBe('kept');
  expect(await changes.removeLevel(ids.none)).toBe('kept');
});

it('keeps other changes that were made during the question', async () => {
  const moving = changes.moveLevel(ids.none, 1);
  const question = await findQuestion(conversation, 'move-level');
  change((map) => moveLevel(map, ids.all, 2));
  question.answer('move');
  expect(await moving).toBe('changed');
  expect(listLevelIds()).toEqual([ids.some, ids.none, ids.all, ids.unused]);
});
