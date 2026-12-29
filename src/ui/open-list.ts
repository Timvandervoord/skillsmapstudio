/** Tells whether this is a field with an open list to choose from. There, Escape only closes the list. */
export function hasOpenList(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLSelectElement)) return false;
  return !CSS.supports('selector(:open)') || target.matches(':open');
}
