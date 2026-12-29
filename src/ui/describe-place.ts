import type { DocumentPath } from '../core/skills-map-file';
import type { Texts } from '../i18n/en';

type PlaceTexts = Texts['places'];

/**
 * Describes a place in a document in words, from large to small. Gives an empty text when it is not
 * about one place. Leaves out what the app has no word for, so a technical name never shows.
 */
export function describePlace(path: DocumentPath, { items, fields }: PlaceTexts): string {
  const parts: string[] = [];
  for (const [position, key] of path.entries()) {
    const next = path[position + 1];
    if (typeof next === 'number' && hasKey(items, key)) {
      // A level has the number that the app shows for it, which starts at 0.
      parts.push(`${items[key]} ${key === 'levels' ? next : next + 1}`);
    } else if (hasKey(fields, key) && !(key === 'ratings' && next !== undefined)) {
      parts.push(fields[key]);
    }
  }
  return parts.join(', ');
}

function hasKey<Words extends object>(words: Words, key: PropertyKey): key is keyof Words {
  return Object.hasOwn(words, key);
}
