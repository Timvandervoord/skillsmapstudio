import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { loadLanguagePreference, saveLanguagePreference } from '../platform/language-preference';
import { LanguageSetting } from './language-setting.svelte';

vi.mock('../platform/language-preference');

beforeEach(() => {
  vi.stubGlobal('navigator', { languages: ['nl-NL', 'en'] });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('follows the browser at first, without saving that as a choice', () => {
  expect(new LanguageSetting().current).toBe('nl');
  expect(saveLanguagePreference).not.toHaveBeenCalled();
});

it('prefers the saved choice over the browser', () => {
  vi.mocked(loadLanguagePreference).mockReturnValue('en');
  expect(new LanguageSetting().current).toBe('en');
});

it('changes and saves the language', () => {
  const setting = new LanguageSetting();
  setting.change('en');
  expect(setting.current).toBe('en');
  expect(saveLanguagePreference).toHaveBeenCalledExactlyOnceWith('en');
});
