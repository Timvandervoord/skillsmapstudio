/**
 * Everything that has a maximum or minimum, both in the interface and when opening a file.
 * Text is counted in UTF-16 code units, the way `maxlength` counts in the browser.
 */
export const limits = {
  /** In UTF-8, for the file as the app saves it: with indentation. */
  fileBytes: 5 * 1024 * 1024,
  minimumLevels: 2,
  levels: 11,
  skills: 200,
  roles: 100,
  outcomesPerSkill: 50,
  rowsPerOutcome: 50,
  /** Names and titles. */
  nameLength: 200,
  /** All other text. */
  textLength: 5000,
} as const;
