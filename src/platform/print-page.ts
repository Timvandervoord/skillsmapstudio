/**
 * Lets the browser print the page, which includes saving as PDF. The browser sends the
 * events `beforeprint` and `afterprint`, just as it does around printing with its own menu. Most do
 * that before this returns, but Safari on an iPad or iPhone can do it later. A browser that refuses to
 * print sends nothing.
 */
export function printPage(): void {
  window.print();
}
