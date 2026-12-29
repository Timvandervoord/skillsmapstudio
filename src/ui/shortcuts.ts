export type Shortcut = 'undo' | 'redo' | 'save';

type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

/** Finds what a key press asks for. Ctrl and Cmd both work, on every operating system. */
export function findShortcut(event: KeyPress): Shortcut | undefined {
  const { ctrlKey, metaKey, shiftKey, altKey } = event;
  // On many keyboards, Ctrl and Alt together type a character.
  if (ctrlKey === metaKey || altKey) return undefined;
  // Upper case with Shift or Caps Lock
  const key = event.key.toLowerCase();
  if (key === 'z') return shiftKey ? 'redo' : 'undo';
  return key === 's' && !shiftKey ? 'save' : undefined;
}
