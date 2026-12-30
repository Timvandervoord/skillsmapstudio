import type { Language } from '../core/language';
import { hasVisibleText } from '../core/visible-text';
import exampleInEnglish from '../examples/lifelong-learning.en.skillsmap.json?raw';
import exampleInDutch from '../examples/lifelong-learning.nl.skillsmap.json?raw';
import { translations } from '../i18n/index';
import type { DocumentTexts } from '../state/file-actions';

const examples: Record<Language, string> = { nl: exampleInDutch, en: exampleInEnglish };

/** Gives the texts that end up in a document or a file name. */
export function createDocumentTexts(language: Language): DocumentTexts {
  const { mapping, standardLevels } = translations[language];
  return {
    fileName: mapping.untitled,
    rescueFileName: mapping.unopened,
    levels: standardLevels,
    createCopyTitle: (title) => `${mapping.copyOf} ${getVisibleTitle(title, mapping)}`,
    example: examples[language],
  };
}

/** Gives the title, or what the app shows when there is none. */
export function getVisibleTitle(title: string, { untitled }: { untitled: string }): string {
  return hasVisibleText(title) ? title : untitled;
}
