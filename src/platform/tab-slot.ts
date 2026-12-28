const name = 'skillsmapstudio.tab';

/** `unavailable`: the browser has no Web Locks, or refuses them. */
export type TabSlot = 'acquired' | 'taken' | 'unavailable';

/**
 * Asks for the slot that only one tab at a time can have. A tab that gets it keeps it until the page
 * closes; there is no way to give it back. Call this once per page: a second call finds it taken.
 */
export async function claimTabSlot(): Promise<TabSlot> {
  try {
    return await new Promise<TabSlot>((resolve, reject) => {
      navigator.locks
        .request(name, { ifAvailable: true }, (lock) => {
          resolve(lock ? 'acquired' : 'taken');
          // The browser holds the lock for as long as this promise is not settled.
          return lock ? new Promise<never>(() => undefined) : undefined;
        })
        .catch(reject);
    });
  } catch {
    return 'unavailable';
  }
}
