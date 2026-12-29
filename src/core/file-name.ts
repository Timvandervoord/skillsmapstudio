import { hasVisibleText } from './visible-text';

/** What an image of a chart can be, which is also the extension of the file. */
export type ImageType = 'png' | 'svg';

/**
 * Without the extension, in UTF-8. Most systems allow 255 bytes for the whole name. This leaves room
 * for what a browser adds, such as "(1)", and for a long folder on Windows.
 */
const maximumBytes = 150;

/** Not allowed in Windows, macOS or Linux, without a meaning, or half a character. */
const unsafeCharacters = /[<>:"/\\|?*\p{Control}\p{Bidi_Control}\p{Unassigned}\p{Surrogate}]/gu;

/** Windows reserves these names, also when a dot and more follow. */
const reservedName = /^(con|prn|aux|nul|conin\$|conout\$|(com|lpt)[1-9¹²³]) *(\.|$)/i;

/**
 * Gives a name for the file of a mapping, which works on every operating system.
 *
 * @param fallback the name without extension when nothing usable is left of the title; has to be a
 *   usable name itself
 */
export function createFileName(title: string, fallback: string): string {
  return `${createStem(title, fallback)}.skillsmap.json`;
}

/** Gives a name for an image that belongs to a mapping, by the same rules as `createFileName`. */
export function createImageFileName(title: string, fallback: string, type: ImageType): string {
  return `${createStem(title, fallback)}.${type}`;
}

function createStem(title: string, fallback: string): string {
  const readable = trim(title.replace(unsafeCharacters, ' ').replace(/\s+/g, ' '));
  const shortened = trim(shorten(readable));
  const stem = hasVisibleText(shortened.replaceAll('.', '')) ? shortened : fallback;
  return `${reservedName.test(stem) ? '_' : ''}${stem}`;
}

/** Windows ignores spaces and dots at the end, and a dot at the start hides a file elsewhere. */
function trim(text: string): string {
  return text.replace(/^[ .]+|[ .]+$/g, '');
}

function shorten(text: string): string {
  // Stops before the first character that does not fit as a whole.
  const { read } = new TextEncoder().encodeInto(text, new Uint8Array(maximumBytes));
  return text.slice(0, read);
}
