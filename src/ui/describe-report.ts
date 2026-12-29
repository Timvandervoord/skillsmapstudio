import type { Language } from '../core/language';
import type { Texts } from '../i18n/en';
import type { Report } from '../state/report-printing.svelte';
import { getVisibleTitle } from './document-texts';

/** Names a report. Browsers propose this as the name of the PDF, so the kind of report comes first. */
export function describeReport(
  report: Report,
  mapTitle: string,
  { reports, mapping }: Pick<Texts, 'reports' | 'mapping'>,
): string {
  return `${reports[report]} – ${getVisibleTitle(mapTitle, mapping)}`;
}

/** Writes a date in words, such as "1 maart 2026". */
export function formatDate(date: Date, language: Language): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(date);
}
