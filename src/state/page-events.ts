import type { Session } from './session.svelte';

/**
 * Saves the last changes when the page hides or closes, and lets the browser warn when there is work
 * that is not in a file, or a file is being written.
 *
 * @returns a function that stops this
 */
export function watchPage({ actions, autosave, document: openDocument }: Session): () => void {
  function save(): void {
    void autosave.flush();
  }
  function handleClosing(event: BeforeUnloadEvent): void {
    // Not only at pagehide, because WebKit loses a change made there.
    save();
    if (openDocument.hasUnsavedWork || actions.isWriting) event.preventDefault();
  }

  document.addEventListener('visibilitychange', save);
  window.addEventListener('beforeunload', handleClosing);
  window.addEventListener('pagehide', save);
  return () => {
    document.removeEventListener('visibilitychange', save);
    window.removeEventListener('beforeunload', handleClosing);
    window.removeEventListener('pagehide', save);
  };
}
