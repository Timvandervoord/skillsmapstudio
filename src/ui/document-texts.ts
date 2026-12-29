import { hasVisibleText } from '../core/visible-text';
import type { Texts } from '../i18n/en';
import type { DocumentTexts } from '../state/file-actions';

/** Gives the texts that end up in a document or a file name. */
export function createDocumentTexts({ mapping, standardLevels }: Texts): DocumentTexts {
  return {
    fileName: mapping.untitled,
    rescueFileName: mapping.unopened,
    levels: standardLevels,
    createCopyTitle: (title) => `${mapping.copyOf} ${getVisibleTitle(title, mapping)}`,
  };
}

/** Gives the title, or what the app shows when there is none. */
export function getVisibleTitle(title: string, { untitled }: { untitled: string }): string {
  return hasVisibleText(title) ? title : untitled;
}
