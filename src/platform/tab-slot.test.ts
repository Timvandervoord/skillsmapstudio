import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimTabSlot } from './tab-slot';

type LockCallback = (lock: object | null) => unknown;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('with Web Locks', () => {
  const held = new Map<string, Promise<unknown>>();

  /** Behaves like the browser: holds a lock until the callback is done, and lets others wait. */
  async function request(name: string, options: LockOptions, callback: LockCallback) {
    await Promise.resolve();
    if (options.ifAvailable && held.has(name)) return callback(null);
    while (held.has(name)) await held.get(name);
    const work = Promise.resolve(callback({ name }));
    held.set(name, work);
    await work;
    held.delete(name);
    return undefined;
  }

  beforeEach(() => {
    held.clear();
    vi.stubGlobal('navigator', { locks: { request } });
  });

  it('gives the slot to the first tab only', async () => {
    expect(await claimTabSlot()).toBe('acquired');
    expect(await claimTabSlot()).toBe('taken');
  });

  it('keeps the slot', async () => {
    await claimTabSlot();
    const released = vi.fn();
    for (const work of held.values()) void work.then(released);
    await new Promise((resolve) => setTimeout(resolve));
    expect(held.size).toBe(1);
    expect(released).not.toHaveBeenCalled();
  });
});

describe('without usable Web Locks', () => {
  it('reports it when the browser does not have them', async () => {
    vi.stubGlobal('navigator', {});
    expect(await claimTabSlot()).toBe('unavailable');
  });

  it('reports it when the browser refuses', async () => {
    const request = () => Promise.reject(new DOMException('refused', 'SecurityError'));
    vi.stubGlobal('navigator', { locks: { request } });
    expect(await claimTabSlot()).toBe('unavailable');
  });
});
