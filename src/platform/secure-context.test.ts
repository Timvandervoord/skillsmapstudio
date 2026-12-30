import { afterEach, expect, it, vi } from 'vitest';
import { hasSecureContext } from './secure-context';

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([true, false])('tells when the browser says %s', (isSecureContext) => {
  vi.stubGlobal('window', { isSecureContext });
  expect(hasSecureContext()).toBe(isSecureContext);
});
