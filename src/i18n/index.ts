import type { Language } from '../core/language';
import { en, type Texts } from './en';
import { nl } from './nl';

export const translations: Record<Language, Texts> = { nl, en };

/** Every language in its own words, so that people recognise theirs. */
export const languageNames: Record<Language, string> = { nl: 'Nederlands', en: 'English' };
