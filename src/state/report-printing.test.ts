import { beforeEach, expect, it } from 'vitest';
import { workshop, workshopIds } from '../core/fixtures/workshop';
import { updateMapping } from '../core/mapping-operations';
import type { SkillsMap } from '../core/schema';
import { createFakePlatform, testTexts } from './fixtures/fake-platform';
import type { Report } from './report-printing.svelte';
import type { Section } from './section';
import { Session } from './session.svelte';

let platform: ReturnType<typeof createFakePlatform>;
let session: Session;
let section: Section;
/** What there was to print, each time that the browser printed. */
let printed: (Report | undefined)[];

/** What a browser does, both for a button and for its own menu. */
function printInBrowser(): void {
  session.printing.start(section);
  printed.push(session.printing.report);
  session.printing.finish();
}

function open(changes: Partial<SkillsMap> = {}): void {
  session.document.replace({ ...workshop, ...changes }, 'saved');
}

beforeEach(() => {
  platform = createFakePlatform();
  session = new Session(platform, () => testTexts);
  section = 'skills';
  printed = [];
  platform.printPage.mockImplementation(printInBrowser);
  open();
});

it.each<[Section, Report | undefined]>([
  ['skills', undefined],
  ['mapping', undefined],
  ['profile', 'profile'],
  ['gaps', 'gaps'],
  ['levels', undefined],
])('prints with the browser on %s the report %s', (current, report) => {
  section = current;
  printInBrowser();
  expect(printed).toEqual([report]);
  expect(session.printing.report).toBeUndefined();
});

it.each<Report>(['profile', 'gaps'])('prints the report %s from every section', (report) => {
  for (section of ['skills', 'profile', 'gaps'] as const) session.printing.print(report);
  expect(printed).toEqual([report, report, report]);
  expect(session.printing.report).toBeUndefined();
});

it('has the report ready before the browser gets the page', () => {
  const ready: (Report | undefined)[] = [];
  platform.printPage.mockImplementation(() => {
    ready.push(session.printing.report);
    printInBrowser();
  });
  section = 'gaps';
  session.printing.print('profile');
  expect(ready).toEqual(['profile']);
  expect(printed).toEqual(['profile']);
  expect(session.printing.report).toBeUndefined();
});

it('forgets what the user asked for once the browser is done', () => {
  session.printing.print('gaps');
  expect(session.printing.report).toBeUndefined();
  printInBrowser();
  expect(printed).toEqual(['gaps', undefined]);
});

it('keeps the report for a browser that prints after it goes on with the page', () => {
  platform.printPage.mockImplementation(() => {});
  session.printing.print('gaps');
  printInBrowser();
  // The user can change the paper, and then the browser makes the pages again.
  printInBrowser();
  expect(printed).toEqual(['gaps', 'gaps']);
  session.printing.forget();
  expect(session.printing.report).toBeUndefined();
  printInBrowser();
  expect(printed.at(-1)).toBeUndefined();
});

it.each([
  ['the user goes on', () => session.printing.forget()],
  [
    'the mapping changes',
    () => session.document.change((map) => updateMapping(map, { title: '' })),
  ],
  ['another mapping opens', () => open({ title: 'Other' })],
])('does not keep a report that the browser refused to print once %s', (_, goOn) => {
  platform.printPage.mockImplementation(() => {});
  session.printing.print('gaps');
  goOn();
  expect(session.printing.report).toBeUndefined();
  printInBrowser();
  expect(printed).toEqual([undefined]);
});

it('forgets the report when printing breaks', () => {
  platform.printPage.mockImplementation(() => {
    throw new Error('refused');
  });
  expect(() => session.printing.print('gaps')).toThrow('refused');
  expect(session.printing.report).toBeUndefined();
  printInBrowser();
  expect(printed.at(-1)).toBeUndefined();
});

const unrated = workshop.roles.map((role) => ({ ...role, ratings: { current: {}, desired: {} } }));

it.each([
  ['no skills', { skills: [], roles: unrated }, 'skills', 'skills'],
  ['no roles', { roles: [] }, 'roles', 'roles'],
  ['no ratings', { roles: unrated }, undefined, 'ratings'],
])('tells why a mapping with %s has no report', (_, changes, profile, gaps) => {
  open(changes);
  expect(session.printing.findObstacle('profile')).toBe(profile);
  expect(session.printing.findObstacle('gaps')).toBe(gaps);
  section = 'gaps';
  session.printing.print('gaps');
  expect(platform.printPage).not.toHaveBeenCalled();
  // The browser then prints the sheet.
  printInBrowser();
  expect(printed).toEqual([undefined]);
});

it('has no report about the gaps between two sides that are the same', () => {
  session.gapChoices.chooseKind('from', 'desired');
  expect(session.printing.findObstacle('gaps')).toBe('same-side');
  expect(session.printing.findObstacle('profile')).toBeUndefined();
  section = 'gaps';
  printInBrowser();
  expect(printed).toEqual([undefined]);
  session.gapChoices.chooseRole('to', workshopIds.supervisor);
  expect(session.printing.findObstacle('gaps')).toBeUndefined();
});

it('has no report without a mapping', () => {
  session = new Session(platform, () => testTexts);
  section = 'gaps';
  printInBrowser();
  session.printing.print('gaps');
  expect(printed).toEqual([undefined]);
});
