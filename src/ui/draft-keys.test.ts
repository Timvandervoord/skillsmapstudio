import { expect, it, vi } from 'vitest';
import { keepHistoryKeys } from './draft-keys';

function press(key: string, modifiers: object = { ctrlKey: true }) {
  return {
    ...{ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...modifiers },
    stopPropagation: vi.fn(),
  };
}

it.each([
  ['undo', press('z'), 1],
  ['redo', press('z', { metaKey: true, shiftKey: true }), 1],
  ['save', press('s'), 0],
  ['typing', press('z', {}), 0],
  ['Enter', press('Enter', {}), 0],
])('keeps %s in the field or not', (_, event, times) => {
  keepHistoryKeys(event);
  expect(event.stopPropagation).toHaveBeenCalledTimes(times);
});
