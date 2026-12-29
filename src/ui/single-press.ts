// For buttons that save or answer a question. Pressing them twice by accident would save twice, or
// answer the next question before anyone can read it.

/** Runs the action, but not for the second click of a double click. */
export function onFirstClick(action: () => void): (event: MouseEvent) => void {
  return ({ detail }) => {
    // The keyboard gives 0.
    if (detail <= 1) action();
  };
}

/** A button reacts again and again as long as the Enter key is down. */
export function ignoreHeldEnter(event: KeyboardEvent): void {
  if (event.key === 'Enter' && event.repeat) event.preventDefault();
}
