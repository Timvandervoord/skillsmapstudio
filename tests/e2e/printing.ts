import type { Page } from '@playwright/test';
import { testId } from '../../src/core/fixtures/bakery';
import { workshop } from '../../src/core/fixtures/workshop';
import type { OutcomeRow, SkillsMap } from '../../src/core/schema';
import { readPdf } from './read-pdf';

/** What there is to print at one moment. */
interface Paper {
  /** Browsers propose this as the name of the file. */
  title: string;
  /** All text that is visible, without empty lines. The cells of a table row have a bar between them. */
  lines: string[];
}

declare global {
  interface Window {
    /** Reads the page while the browser prints. No test can do that itself, because the page waits. */
    printing: {
      /** What was on paper, for each time that the browser made pages. */
      papers: Paper[];
      /** The same for each call of `window.print()`, with the report only. */
      calls: (Paper | undefined)[];
    };
  }
}

/** Call this before the page opens. */
export async function watchPrinting(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const read = (text: string): Paper => ({
      title: document.title,
      lines: text
        .replace(/\s*\t[\t ]*/g, ' | ')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== ''),
    });
    window.printing = { papers: [], calls: [] };
    // These styles only change when the browser really makes pages, after `beforeprint`.
    matchMedia('print').addEventListener('change', ({ matches }) => {
      if (matches) window.printing.papers.push(read(document.body.innerText));
    });
    // Without a window Chromium makes no pages here, but it does everything around that. This comes
    // before the listener of the app, which takes the report away.
    addEventListener('afterprint', () => {
      const report = document.querySelector('article');
      window.printing.calls.push(report ? read(report.textContent) : undefined);
    });
  });
}

/** Lets the browser print, as with Ctrl+P or Cmd+P. */
export async function printWithBrowser(page: Page): Promise<Paper & { pages: string[] }> {
  const pdf = await page.pdf({ preferCSSPageSize: true, format: 'A4' });
  const paper = await page.evaluate(() => window.printing.papers.at(-1));
  if (!paper) throw new Error('The browser did not print');
  return { ...paper, pages: readPdf(pdf) };
}

/** Gives what was ready to print, for each time that the app asked the browser for it. */
export const readPrintCalls = (page: Page) => page.evaluate(() => window.printing.calls);

/** Shows the paper on the screen, so that a test can find things on it by role. */
export async function showPaper(page: Page): Promise<void> {
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
}

export async function hidePaper(page: Page): Promise<void> {
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: null });
}

export const createRow = (
  id: number,
  type: OutcomeRow['type'],
  parts: Partial<OutcomeRow>,
): OutcomeRow => ({
  id: testId(id),
  type,
  verb: '',
  object: '',
  preposition: '',
  context: '',
  verbParticle: '',
  requirement: '',
  ...parts,
});

/** The worked example, with rows at two learning outcomes: one with a level and one without. */
export const workshopWithRows: SkillsMap = {
  ...workshop,
  skills: workshop.skills.map((skill) => ({
    ...skill,
    outcomes: skill.outcomes.map((outcome) => {
      if (outcome.title === 'Solves complaints') {
        const rows = [
          createRow(601, 'responsibility', {
            verb: 'Picks',
            object: 'complaints',
            verbParticle: 'up',
            preposition: 'from',
            context: 'customers',
            requirement: 'within a day',
          }),
          createRow(602, 'skill', { verb: 'Finds', object: 'the cause' }),
          createRow(603, 'knowledge', { object: 'steps of the procedure' }),
        ];
        return { ...outcome, rows };
      }
      if (outcome.title !== 'Knows the house rules') return outcome;
      return { ...outcome, rows: [createRow(604, 'knowledge', { object: 'opening hours' })] };
    }),
  })),
};
