import { afterEach, expect, it, vi } from 'vitest';
import { printPage } from './print-page';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('lets the browser print the page', () => {
  const print = vi.fn();
  vi.stubGlobal('window', { print });
  printPage();
  expect(print).toHaveBeenCalledOnce();
});
