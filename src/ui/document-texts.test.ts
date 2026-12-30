import { expect, it } from 'vitest';
import { createFileName } from '../core/file-name';
import { languages } from '../core/language';
import { createDocumentTexts } from './document-texts';

it.each([
  ['nl', 'Bakkerij', 'Kopie van Bakkerij'],
  ['nl', '', 'Kopie van Naamloze mapping'],
  ['en', 'Bakery', 'Copy of Bakery'],
  ['en', '  ', 'Copy of Untitled mapping'],
  ['en', '\u200b', 'Copy of Untitled mapping'],
] as const)('names a copy in %s of "%s"', (language, title, copyTitle) => {
  expect(createDocumentTexts(language).createCopyTitle(title)).toBe(copyTitle);
});

it.each(languages)('has usable and different file names in %s', (language) => {
  const { fileName, rescueFileName } = createDocumentTexts(language);
  // These are not cleaned, so cleaning may not change them.
  for (const name of [fileName, rescueFileName]) {
    expect(createFileName(name, 'wrong')).toBe(createFileName('', name));
  }
  expect(rescueFileName).not.toBe(fileName);
});
