import { expect, it } from 'vitest';
import { translations } from '../i18n/index';
import { describeReport, formatDate } from './describe-report';

it.each([
  ['nl', 'profile', 'Skillsprofiel – Workshop'],
  ['nl', 'gaps', 'Gaprapport – Workshop'],
  ['en', 'profile', 'Skills profile – Workshop'],
  ['en', 'gaps', 'Gap report – Workshop'],
] as const)('names in %s the report %s after the mapping', (language, report, name) => {
  expect(describeReport(report, 'Workshop', translations[language])).toBe(name);
});

it('names a report about a mapping without a title', () => {
  expect(describeReport('gaps', ' ', translations.en)).toBe('Gap report – Untitled mapping');
});

it('writes the month as a word, because the order of numbers differs per country', () => {
  const date = new Date(2026, 2, 1);
  expect(formatDate(date, 'nl')).toBe('1 maart 2026');
  expect(formatDate(date, 'en')).toBe('March 1, 2026');
});
