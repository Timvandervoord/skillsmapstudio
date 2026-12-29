import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bakery, ids } from '../core/fixtures/bakery';
import { limits } from '../core/limits';
import { type MappingFields, updateMapping } from '../core/mapping-operations';
import type { SkillsMap } from '../core/schema';
import { updateSkill } from '../core/skill-operations';
import * as skillsMapFile from '../core/skills-map-file';
import { createLargeMap } from './fixtures/large-map';
import { OpenDocument } from './open-document.svelte';

const onChange = vi.fn();
let document: OpenDocument;

function edit(changes: Partial<MappingFields>) {
  return (map: SkillsMap) => updateMapping(map, changes);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-05-01T10:00:00.000Z') });
  onChange.mockClear();
  document = new OpenDocument(onChange);
  document.replace(bakery, 'saved');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('without a document', () => {
  it('has nothing to undo, save or change', () => {
    const empty = new OpenDocument(onChange);
    onChange.mockClear();
    empty.undo();
    empty.redo();
    expect(empty.map).toBeUndefined();
    expect(empty.status).toBeUndefined();
    expect([empty.canUndo, empty.canRedo, empty.hasUnsavedWork]).toEqual([false, false, false]);
    expect(empty.isNearSizeLimit).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(() => empty.change(edit({ title: 'New' }))).toThrow();
  });
});

describe('changing', () => {
  it('applies an operation and sets the time', () => {
    expect(document.change(edit({ title: 'Shop' }))).toEqual({ ok: true });
    expect(document.map).toEqual({
      ...bakery,
      title: 'Shop',
      updatedAt: '2026-05-01T10:00:00.000Z',
    });
    expect(document.status).toBe('unsaved');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('has another revision after every change, but not after a refusal', () => {
    const seen = [document.revision];
    const note = () => seen.push(document.revision);
    document.change(edit({ title: 'Shop' }));
    note();
    document.undo();
    note();
    document.redo();
    note();
    document.replace(bakery, 'saved');
    note();
    expect(new Set(seen).size).toBe(5);
    document.change(edit({ title: 'x'.repeat(limits.nameLength + 1) }));
    expect(document.revision).toBe(seen.at(-1));
  });

  it('passes on why a change is refused, and keeps everything as it was', () => {
    document.change(edit({ title: 'Shop' }));
    document.undo();
    onChange.mockClear();
    const title = 'x'.repeat(limits.nameLength + 1);
    expect(document.change(edit({ title }))).toEqual({
      ok: false,
      error: { code: 'text-too-long', field: 'title' },
    });
    expect(document.map).toBe(bakery);
    expect([document.canUndo, document.canRedo]).toEqual([false, true]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('makes no step when nothing is different', () => {
    document.change(edit({ title: 'Shop' }));
    document.undo();
    expect(document.change(edit({ title: bakery.title }))).toEqual({ ok: true });
    expect(document.map).toBe(bakery);
    expect([document.canUndo, document.canRedo]).toEqual([false, true]);
  });
});

describe('undo and redo', () => {
  it('goes back and forth through the whole document', () => {
    document.change(edit({ title: 'One' }));
    const one = document.map;
    document.change(edit({ title: 'Two' }));
    const two = document.map;
    document.undo();
    expect(document.map).toBe(one);
    document.undo();
    expect(document.map).toBe(bakery);
    expect([document.canUndo, document.canRedo]).toEqual([false, true]);
    document.redo();
    document.redo();
    expect(document.map).toBe(two);
    expect([document.canUndo, document.canRedo]).toEqual([true, false]);
  });

  it('reports a change', () => {
    document.change(edit({ title: 'One' }));
    onChange.mockClear();
    document.undo();
    document.redo();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('forgets what was undone after another change', () => {
    document.change(edit({ title: 'One' }));
    document.undo();
    document.change(edit({ title: 'Two' }));
    expect(document.canRedo).toBe(false);
  });

  it('keeps 50 steps', () => {
    for (let step = 1; step <= 60; step++) document.change(edit({ title: `${step}` }));
    for (let step = 0; step < 50; step++) document.undo();
    expect(document.map?.title).toBe('10');
    expect(document.canUndo).toBe(false);
  });

  it('starts again with another document', () => {
    document.change(edit({ title: 'One' }));
    document.change(edit({ title: 'Two' }));
    document.undo();
    document.replace(bakery, 'saved');
    expect([document.canUndo, document.canRedo]).toEqual([false, false]);
  });
});

describe('typing', () => {
  function type(title: string) {
    for (const end of title.split('').keys()) {
      document.change(edit({ title: title.slice(0, end + 1) }), 'title');
    }
  }

  it('is one step in one field', () => {
    type('Shop');
    expect(document.map?.title).toBe('Shop');
    document.undo();
    expect(document.map).toBe(bakery);
    document.redo();
    expect(document.map?.title).toBe('Shop');
  });

  it('is another step in another field, and after leaving the field', () => {
    type('One');
    document.change(edit({ description: 'Text' }), 'description');
    type('Two');
    document.endTyping('title');
    type('Three');
    const titles = [];
    for (; document.canUndo; document.undo()) titles.push(document.map?.title);
    expect(titles).toEqual(['Three', 'Two', 'One', 'One']);
  });

  it('goes on when another field ends its typing', () => {
    type('One');
    document.endTyping('description');
    type('One and more');
    document.undo();
    expect(document.map).toBe(bakery);
  });

  it('is another step after a change that is not typing', () => {
    type('One');
    document.change(edit({ title: 'Button' }));
    type('Two');
    document.undo();
    expect(document.map?.title).toBe('Button');
    document.undo();
    expect(document.map?.title).toBe('One');
  });

  it.each(['undo', 'redo'] as const)('is another step after %s', (name) => {
    type('One');
    document.endTyping('title');
    type('Two');
    document.undo();
    if (name === 'redo') document.redo();
    const before = document.map;
    type('Three');
    document.undo();
    expect(document.map).toBe(before);
  });

  it('does not continue in another document', () => {
    type('One');
    document.replace(bakery, 'saved');
    type('Two');
    document.undo();
    expect(document.map).toBe(bakery);
  });

  it('leaves no step when the old text is back, and can go on after that', () => {
    type('Shop');
    document.change(edit({ title: bakery.title }), 'title');
    expect(document.map).toBe(bakery);
    expect([document.canUndo, document.status]).toEqual([false, 'saved']);
    type('Shop');
    document.undo();
    expect(document.map).toBe(bakery);
  });

  it('goes on as the same step after a refused change', () => {
    type('Shop');
    document.change(edit({ title: 'x'.repeat(limits.nameLength + 1) }), 'title');
    type('Shopping');
    document.undo();
    expect(document.map).toBe(bakery);
  });
});

describe('typing something that is refused', () => {
  const name = 'name of Cleaning';
  const tooLong = 'x'.repeat(limits.nameLength + 1);
  const type = (text: string) =>
    document.changeText((map) => updateSkill(map, ids.cleaning, { name: text }), name, text);
  const finish = {
    undo: () => document.undo(),
    endTyping: () => document.endTyping(name),
  };
  const getName = () => document.map?.skills.at(-1)?.name;
  let before: SkillsMap | undefined;

  // The step before the typing, which has to stay as it is.
  beforeEach(() => {
    document.change(edit({ title: 'Shop' }));
    before = document.map;
  });

  it('keeps the text for the field, until it is valid', () => {
    expect(type('')).toEqual({ ok: false, error: { code: 'blank-name', field: 'name' } });
    expect(document.findRefusedText(name)).toEqual({
      field: name,
      text: '',
      error: { code: 'blank-name', field: 'name' },
    });
    expect(document.findRefusedText('another field')).toBeUndefined();
    expect(document.map).toBe(before);
    expect(type('Mopping')).toEqual({ ok: true });
    expect(document.findRefusedText(name)).toBeUndefined();
    type('');
    // Not a change, but valid again
    type('Mopping');
    expect(document.findRefusedText(name)).toBeUndefined();
  });

  it.each(['undo', 'endTyping'] as const)(
    'goes back to before the typing with %s after erasing everything',
    (action) => {
      for (const text of ['Clean', 'C', '']) type(text);
      expect(getName()).toBe('C');
      onChange.mockClear();
      finish[action]();
      expect(document.map).toBe(before);
      expect(onChange).toHaveBeenCalledOnce();
      expect(document.findRefusedText(name)).toBeUndefined();
      expect(document.canRedo).toBe(false);
      document.undo();
      expect(document.map).toBe(bakery);
      expect(document.canUndo).toBe(false);
    },
  );

  it.each(['undo', 'endTyping'] as const)(
    'goes back to the last valid text with %s after a text that is too long',
    (action) => {
      type('Mopping');
      const valid = document.map;
      type(tooLong);
      finish[action]();
      expect(document.map).toBe(valid);
      expect(document.findRefusedText(name)).toBeUndefined();
      document.undo();
      expect(document.map).toBe(before);
    },
  );

  it.each(['', tooLong])('undoes only the typing when nothing valid came before: %j', (text) => {
    type(text);
    document.undo();
    expect(document.map).toBe(before);
    expect(document.findRefusedText(name)).toBeUndefined();
  });

  it('still goes back to the start after undoing a text that is too long', () => {
    type('Clean');
    type(tooLong);
    document.undo();
    type('C');
    type('');
    document.undo();
    expect(document.map).toBe(before);
  });

  it('stays when another field ends its typing', () => {
    type('Clean');
    type('');
    document.endTyping('another field');
    expect(document.findRefusedText(name)).toBeDefined();
    document.undo();
    expect(document.map).toBe(before);
  });

  it('can be undone when there is nothing else to undo', () => {
    document.replace(bakery, 'saved');
    type('');
    expect(document.canUndo).toBe(true);
    document.undo();
    expect(document.canUndo).toBe(false);
    expect([document.map, document.status]).toEqual([bakery, 'saved']);
  });

  it('cannot be mixed with redo, which waits until the text is gone', () => {
    document.undo();
    type('');
    expect(document.canRedo).toBe(false);
    document.redo();
    expect(document.map).toBe(bakery);
    expect(document.findRefusedText(name)).toBeDefined();
    document.undo();
    expect(document.canRedo).toBe(true);
    document.redo();
    expect(document.map).toBe(before);
  });

  it('is forgotten with another change or another document', () => {
    type('');
    document.change(edit({ description: 'Text' }));
    expect(document.findRefusedText(name)).toBeUndefined();
    type('');
    document.replace(bakery, 'saved');
    expect(document.findRefusedText(name)).toBeUndefined();
    expect(document.canUndo).toBe(false);
  });
});

describe('the status', () => {
  it.each(['new', 'saved'] as const)('is %s again after undoing every change', (status) => {
    document.replace(bakery, status);
    expect(document.status).toBe(status);
    document.change(edit({ title: 'One' }));
    expect([document.status, document.hasUnsavedWork]).toEqual(['unsaved', true]);
    document.undo();
    expect([document.status, document.hasUnsavedWork]).toEqual([status, false]);
  });

  it('is unsaved for a document that is in no file, whatever is undone', () => {
    document.replace(bakery, 'unsaved');
    expect(document.status).toBe('unsaved');
    document.change(edit({ title: 'One' }));
    document.undo();
    expect(document.status).toBe('unsaved');
  });

  it('follows the version that was saved, not the newest one', () => {
    document.change(edit({ title: 'One' }));
    const saved = document.map;
    document.change(edit({ title: 'Two' }));
    if (saved) document.markSaved(saved);
    expect(document.status).toBe('unsaved');
    document.undo();
    expect(document.status).toBe('saved');
    document.undo();
    expect(document.status).toBe('unsaved');
  });

  it('reports a change when a version is saved or its file is lost', () => {
    onChange.mockClear();
    document.markSaved(bakery);
    expect(onChange).toHaveBeenCalledTimes(1);
    document.markFileLost();
    expect(document.status).toBe('unsaved');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('stays new when saving never succeeded', () => {
    document.replace(bakery, 'new');
    document.markFileLost();
    expect(document.status).toBe('new');
  });
});

describe('the size', () => {
  it('warns from 90% of the maximum', () => {
    const start = Math.ceil(limits.fileBytes * 0.9);
    document.replace(createLargeMap(start - 1), 'saved');
    expect(document.isNearSizeLimit).toBe(false);
    document.change(edit({ title: `${document.map?.title}!` }));
    expect(document.isNearSizeLimit).toBe(true);
    document.undo();
    expect(document.isNearSizeLimit).toBe(false);
  });

  it('allows a change up to the maximum, and refuses one byte more', () => {
    const map = createLargeMap(limits.fileBytes - 1);
    document.replace(map, 'saved');
    expect(document.change(edit({ title: `${map.title}é` }))).toEqual({
      ok: false,
      error: { code: 'document-too-large' },
    });
    expect(document.map).toBe(map);
    expect([document.canUndo, document.status]).toEqual([false, 'saved']);
    expect(document.change(edit({ title: `${map.title}!` }))).toEqual({ ok: true });
  });

  it('is measured only once per change', () => {
    document.change(edit({ title: 'One' }));
    const measure = vi.spyOn(skillsMapFile, 'measureSkillsMap');
    document.change(edit({ title: 'Two' }));
    expect(measure).toHaveBeenCalledOnce();
    void document.isNearSizeLimit;
    document.undo();
    document.redo();
    void document.isNearSizeLimit;
    expect(measure).toHaveBeenCalledOnce();
  });

  it('always allows to make it smaller', () => {
    document.replace(createLargeMap(limits.fileBytes + 100), 'saved');
    expect(document.change(edit({ title: 'Baker' }))).toEqual({ ok: true });
    expect(document.change(edit({ title: 'Bakes' })).ok).toBe(false);
  });
});
