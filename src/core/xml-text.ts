/** Everything outside what XML 1.0 allows: control characters, half characters, U+FFFE and U+FFFF. */
const invalidCharacters = /[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;

/**
 * Removes the characters that no XML file can contain, not even escaped. One of them in the text of
 * a user is enough to make a whole SVG file unreadable. Does not escape anything.
 */
export function removeInvalidXmlCharacters(text: string): string {
  return text.replace(invalidCharacters, '');
}
