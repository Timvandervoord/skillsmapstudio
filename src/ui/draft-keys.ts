import { findShortcut } from './shortcuts';

type HistoryKeyPress = Parameters<typeof findShortcut>[0] & Pick<KeyboardEvent, 'stopPropagation'>;

/**
 * Leaves undo and redo to the browser. Call this for a key press in a field with text that does not
 * belong in the document yet, because undo there would take back an older step than the typing.
 */
export function keepHistoryKeys(event: HistoryKeyPress): void {
  const shortcut = findShortcut(event);
  // The app listens on the window, so this is enough to stay out of the document.
  if (shortcut === 'undo' || shortcut === 'redo') event.stopPropagation();
}
