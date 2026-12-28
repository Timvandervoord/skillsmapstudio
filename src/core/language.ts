/** The languages of the interface. */
export const languages = ['nl', 'en'] as const;

export type Language = (typeof languages)[number];

const fallback: Language = 'en';

/** Tells whether a value from outside, such as storage, is a language of the interface. */
export function isLanguage(value: unknown): value is Language {
  return languages.some((language) => language === value);
}

/**
 * Chooses the first language that the interface has, or English when it has none of them.
 *
 * @param preferred language tags such as `nl-BE`, in order of preference
 */
export function chooseLanguage(preferred: readonly string[]): Language {
  return preferred.map((tag) => tag.toLowerCase().split('-')[0]).find(isLanguage) ?? fallback;
}
