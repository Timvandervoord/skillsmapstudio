import { translations } from '../i18n/index';
import type { Texts } from '../i18n/en';
import { LanguageSetting } from '../state/language-setting.svelte';

export const languageSetting = new LanguageSetting();

/** The texts in the current language. Call it in the markup, so that they follow a change. */
export function getTexts(): Texts {
  return translations[languageSetting.current];
}
