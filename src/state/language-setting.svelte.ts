import { chooseLanguage, type Language } from '../core/language';
import { loadLanguagePreference, saveLanguagePreference } from '../platform/language-preference';

/** The language of the interface: the saved choice, or else the language of the browser. */
export class LanguageSetting {
  #current: Language = $state(loadLanguagePreference() ?? chooseLanguage(navigator.languages));

  get current(): Language {
    return this.#current;
  }

  change(language: Language): void {
    this.#current = language;
    saveLanguagePreference(language);
  }
}
