/**
 * Whether the browser gives this page everything the app needs. Over `http`, on another address than
 * this computer, there are no functions to make ids and to notice other tabs.
 */
export function hasSecureContext(): boolean {
  return window.isSecureContext;
}
