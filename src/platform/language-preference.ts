import { isLanguage, type Language } from '../core/language';

const key = 'skillsmapstudio.language';

/** Returns the language that was saved in this browser, if there is one that still exists. */
export function loadLanguagePreference(): Language | undefined {
  try {
    const value = localStorage.getItem(key);
    return isLanguage(value) ? value : undefined;
  } catch {
    // Browsers can block storage. Then every visit starts in the language of the browser.
    return undefined;
  }
}

/** Saves the language in this browser. Does nothing when the browser blocks storage. */
export function saveLanguagePreference(language: Language): void {
  try {
    localStorage.setItem(key, language);
  } catch {
    // The choice still applies until the page closes, and there is nothing the user has to do.
  }
}
