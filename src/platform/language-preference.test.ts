import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadLanguagePreference, saveLanguagePreference } from './language-preference';

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('with storage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoryStorage());
  });

  it('has no preference at first', () => {
    expect(loadLanguagePreference()).toBeUndefined();
  });

  it('returns the last saved language', () => {
    saveLanguagePreference('en');
    saveLanguagePreference('nl');
    expect(loadLanguagePreference()).toBe('nl');
  });

  it.each(['de', '', '"nl"', '__proto__'])('ignores the unknown value %j', (value) => {
    vi.stubGlobal('localStorage', { getItem: () => value });
    expect(loadLanguagePreference()).toBeUndefined();
  });
});

describe('without usable storage', () => {
  function blockStorage(): never {
    throw new DOMException('blocked', 'SecurityError');
  }

  it('does not fail when the methods throw', () => {
    vi.stubGlobal('localStorage', { getItem: blockStorage, setItem: blockStorage });
    expect(loadLanguagePreference()).toBeUndefined();
    expect(() => saveLanguagePreference('nl')).not.toThrow();
  });

  it('does not fail when the browser refuses access to localStorage itself', () => {
    vi.stubGlobal('localStorage', undefined);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: blockStorage });
    expect(loadLanguagePreference()).toBeUndefined();
    expect(() => saveLanguagePreference('nl')).not.toThrow();
  });
});
