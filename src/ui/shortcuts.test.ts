import { expect, it } from 'vitest';
import { findShortcut } from './shortcuts';

const plain = { ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

it.each([
  [{ key: 'z', ctrlKey: true }, 'undo'],
  [{ key: 'z', metaKey: true }, 'undo'],
  [{ key: 'Z', ctrlKey: true }, 'undo'],
  [{ key: 'Z', ctrlKey: true, shiftKey: true }, 'redo'],
  [{ key: 'z', metaKey: true, shiftKey: true }, 'redo'],
  [{ key: 's', ctrlKey: true }, 'save'],
  [{ key: 's', metaKey: true }, 'save'],
  [{ key: 'S', metaKey: true, shiftKey: true }, undefined],
  [{ key: 'z' }, undefined],
  [{ key: 'z', ctrlKey: true, altKey: true }, undefined],
  [{ key: 'z', ctrlKey: true, metaKey: true }, undefined],
  [{ key: 'a', ctrlKey: true }, undefined],
] as const)('finds in %j: %s', (press, shortcut) => {
  expect(findShortcut({ ...plain, ...press })).toBe(shortcut);
});
