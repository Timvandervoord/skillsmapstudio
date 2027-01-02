import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';
import { testId } from '../../src/core/fixtures/bakery';
import { createScale } from '../../src/core/fixtures/scale';
import { workshop } from '../../src/core/fixtures/workshop';
import { limits } from '../../src/core/limits';
import type { SkillsMap } from '../../src/core/schema';
import {
  clickWithFocus,
  isChromium,
  downloadRoute,
  editLevels,
  expectSameContent,
  openFile,
  saveFile,
  startMapping,
  unfoldAll,
} from './helpers';
import {
  createRow,
  hidePaper,
  printPages,
  printWithBrowser,
  readPrintCalls,
  showPaper,
  watchPrinting,
  workshopWithRows,
} from './printing';
import { expectSide, readChart } from './read-chart';

/** Every test here also fails on an error, or on something that the security policy stops. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', ({ message }) => problems.push(message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({ contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime('2026-03-01T12:00:00');
  await watchPrinting(page);
});

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const report = (page: Page) => page.getByRole('article');
const choice = (page: Page, group: string, name: 'Role' | 'Rating') =>
  page
    .getByRole('group', { name: group, exact: true })
    .getByRole('combobox', { name, exact: true });
const withoutSpaces = (text: string) => text.replace(/\s/g, '');

/**
 * Checks all text on paper. Every browser has its own rules for the space around the parts of a table
 * and an image, so outside Chromium only the text itself and its order count.
 */
function expectLines(page: Page, actual: string[], expected: string[]): void {
  const flatten = (lines: string[]) => withoutSpaces(lines.join('')).replaceAll('|', '');
  if (isChromium(page)) expect(actual).toEqual(expected);
  else expect(flatten(actual)).toBe(flatten(expected));
}

async function goTo(page: Page, section: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: section, exact: true }).click();
  await page.getByRole('heading', { level: 2, name: section, exact: true }).waitFor();
}

async function openAt(page: Page, map: SkillsMap, section: string): Promise<void> {
  await openFile(page, map);
  await goTo(page, section);
}

/** Gives the mapping a title of a number of lines on paper. */
const makeTitle = (page: Page, lines: number) =>
  page
    .getByRole('textbox', { name: 'Title of the mapping' })
    .fill(Array.from({ length: lines }, () => 'Bakery'.repeat(7)).join(' '));

/** What the chart says: the numbers at the rings and in the legend come first. */
const chartLines = (from: string, to: string, unrated: string, levels: string) => [
  ...['0', '1', '2', '3', '4', '5', '0', '1', '2', '3', '4', '5'],
  ...['Workshop', from, to],
  ...['Handling complaints', 'Planning', 'Consulting', 'Reporting', unrated],
  ...['Purchasing', 'Managing stock', levels],
  ...['0 Unfamiliar', '1 Aware', '2 Assisted', '3 Independent', '4 Leading', '5 Expert'],
];

/** Calculated by hand from the table in docs/plannen/mijlpaal-5.md. */
const expected = {
  'nl-NL': {
    profileSection: 'Skillsprofiel',
    gapsSection: 'Gapanalyse',
    profileTitle: 'Skillsprofiel – Workshop',
    profile: [
      ...['Workshop', 'Skillsprofiel'],
      ...['Rol: Planner', 'Inschatting: huidig', 'Datum: 1 maart 2026'],
      '1 skill is nog niet ingeschat.',
      'Niveau en leeruitkomsten per skill',
      ...['Handling complaints', 'Niveau: 2 Assisted'],
      ...['Records complaints', 'Niveau: 2 Assisted'],
      'Zonder niveau',
      'Zonder niveau is niet bekend of deze leeruitkomsten bij dit profiel horen.',
      ...['Knows the house rules', 'Regels', 'Type | Onderwerp'],
      ...['K', 'Kennis | opening hours', 'opening hours'],
      ...['Planning', 'Niveau: 3 Independent'],
      'Deze skill heeft geen leeruitkomsten tot en met dit niveau.',
      ...['Consulting', 'Niveau: 4 Leading', 'Leads a meeting', 'Niveau: 3 Independent'],
      ...['Reporting', 'Nog niet ingeschat'],
      ...['Purchasing', 'Niveau: 0 Unfamiliar'],
      'Deze skill heeft geen leeruitkomsten tot en met dit niveau.',
      ...['Managing stock', 'Niveau: 0 Unfamiliar', 'Deze skill heeft nog geen leeruitkomsten.'],
    ],
    gapsTitle: 'Gaprapport – Workshop',
    gaps: [
      ...['Workshop', 'Gaprapport'],
      ...['Van: Planner, huidig', 'Naar: Planner, gewenst', 'Datum: 1 maart 2026'],
      'Spinnenweb',
      ...chartLines(
        ...([
          'Van, huidig: Planner',
          'Naar, gewenst: Planner',
          'nog niet ingeschat',
          'Niveaus',
        ] as const),
      ),
      ...['Gap per skill', 'Totale gap: 3 niveaus'],
      '1 skill is nog niet ingeschat en telt niet mee.',
      ...['Skill | Gap | Van, huidig:', 'Planner | Naar, gewenst:', 'Planner | Status'],
      'Handling complaints | 2 | 2 Assisted | 4 Leading | Nog niet behaald',
      'Planning | 0 | 3 Independent | 3 Independent | Behaald',
      'Consulting | 0 | 4 Leading | 2 Assisted | Hoger dan nodig',
      'Reporting | niet bekend | Nog niet ingeschat | 3 Independent | Niet ingeschat',
      'Purchasing | 1 | 0 Unfamiliar | 1 Aware | Nog niet behaald',
      'Managing stock | 0 | 0 Unfamiliar | 0 Unfamiliar | Behaald',
      'Ontbrekende leeruitkomsten',
      ...['Handling complaints', 'Gap 2: 2 Assisted → 4 Leading'],
      ...['Solves complaints', 'Niveau: 3 Independent', 'Regels'],
      'Type | Werkwoord | Onderwerp | Vervoeging | Voorzetsel | Context | Regeleisen',
      ...['R', 'Verantwoordelijkheid | Picks | complaints | up | from | customers | within a day'],
      'Picks complaints up from customers within a day',
      ...['V', 'Vaardigheid | Finds | the cause |', 'Finds the cause'],
      ...['K', 'Kennis | steps of the procedure |', 'steps of the procedure'],
      ...['Prevents complaints', 'Niveau: 4 Leading'],
      ...['Zonder niveau', 'Zonder niveau is niet bekend of deze leeruitkomsten nodig zijn.'],
      ...['Knows the house rules', 'Regels', 'Type | Onderwerp'],
      ...['K', 'Kennis | opening hours', 'opening hours'],
      ...['Purchasing', 'Gap 1: 0 Unfamiliar → 1 Aware', 'Places an order', 'Niveau: 1 Aware'],
    ],
  },
  'en-GB': {
    profileSection: 'Skills profile',
    gapsSection: 'Gap analysis',
    profileTitle: 'Skills profile – Workshop',
    profile: [
      ...['Workshop', 'Skills profile'],
      ...['Role: Planner', 'Rating: current', 'Date: March 1, 2026'],
      '1 skill is not rated yet.',
      'Level and learning outcomes for each skill',
      ...['Handling complaints', 'Level: 2 Assisted'],
      ...['Records complaints', 'Level: 2 Assisted'],
      'Without a level',
      'Without a level, it is not known whether these learning outcomes belong to this profile.',
      ...['Knows the house rules', 'Rows', 'Type | Object'],
      ...['K', 'Knowledge | opening hours', 'opening hours'],
      ...['Planning', 'Level: 3 Independent'],
      'This skill has no learning outcomes up to and including this level.',
      ...['Consulting', 'Level: 4 Leading', 'Leads a meeting', 'Level: 3 Independent'],
      ...['Reporting', 'Not rated yet'],
      ...['Purchasing', 'Level: 0 Unfamiliar'],
      'This skill has no learning outcomes up to and including this level.',
      ...['Managing stock', 'Level: 0 Unfamiliar', 'This skill has no learning outcomes yet.'],
    ],
    gapsTitle: 'Gap report – Workshop',
    gaps: [
      ...['Workshop', 'Gap report'],
      ...['From: Planner, current', 'To: Planner, desired', 'Date: March 1, 2026'],
      'Radar chart',
      ...chartLines(
        ...(['From, current: Planner', 'To, desired: Planner', 'not rated yet', 'Levels'] as const),
      ),
      ...['Gap for each skill', 'Total gap: 3 levels'],
      '1 skill is not rated yet and does not count.',
      ...['Skill | Gap | From, current:', 'Planner | To, desired:', 'Planner | Status'],
      'Handling complaints | 2 | 2 Assisted | 4 Leading | Not met yet',
      'Planning | 0 | 3 Independent | 3 Independent | Met',
      'Consulting | 0 | 4 Leading | 2 Assisted | Higher than needed',
      'Reporting | not known | Not rated yet | 3 Independent | Not rated',
      'Purchasing | 1 | 0 Unfamiliar | 1 Aware | Not met yet',
      'Managing stock | 0 | 0 Unfamiliar | 0 Unfamiliar | Met',
      'Missing learning outcomes',
      ...['Handling complaints', 'Gap 2: 2 Assisted → 4 Leading'],
      ...['Solves complaints', 'Level: 3 Independent', 'Rows'],
      'Type | Verb | Object | Verb particle | Preposition | Context | Requirements',
      ...['R', 'Responsibility | Picks | complaints | up | from | customers | within a day'],
      'Picks complaints up from customers within a day',
      ...['S', 'Skill | Finds | the cause |', 'Finds the cause'],
      ...['K', 'Knowledge | steps of the procedure |', 'steps of the procedure'],
      ...['Prevents complaints', 'Level: 4 Leading'],
      ...['Without a level'],
      'Without a level, it is not known whether these learning outcomes are needed.',
      ...['Knows the house rules', 'Rows', 'Type | Object'],
      ...['K', 'Knowledge | opening hours', 'opening hours'],
      ...['Purchasing', 'Gap 1: 0 Unfamiliar → 1 Aware', 'Places an order', 'Level: 1 Aware'],
    ],
  },
};

for (const locale of ['nl-NL', 'en-GB'] as const) {
  test.describe(`in ${locale}`, () => {
    test.use({ locale });
    const texts = expected[locale];

    test('has all of the skills profile on paper, as calculated by hand', async ({ page }) => {
      await openAt(page, workshopWithRows, texts.profileSection);
      // The first option is current, the second one desired.
      await main(page).getByRole('combobox').nth(1).selectOption({ index: 0 });
      const { title, lines, pages } = await printWithBrowser(page);
      expect(title).toBe(texts.profileTitle);
      expectLines(page, lines, texts.profile);
      // It is not only in the page, but also in the PDF.
      if (!pages) return;
      expect(pages).toHaveLength(1);
      expect(pages[0]).toContain('KnowsthehouserulesTypeO');
    });

    test('has all of the gap report on paper, as calculated by hand', async ({ page }) => {
      await openAt(page, workshopWithRows, texts.gapsSection);
      const { title, lines, pages } = await printWithBrowser(page);
      expect(title).toBe(texts.gapsTitle);
      expectLines(page, lines, texts.gaps);
      if (!pages) return;
      expect(pages).toHaveLength(2);
      const text = pages.join('');
      for (const { name } of workshop.skills) expect(text).toContain(withoutSpaces(name));
    });

    test('has accessible reports', async ({ page }) => {
      await openFile(page, workshopWithRows);
      for (const section of [texts.profileSection, texts.gapsSection]) {
        await goTo(page, section);
        await showPaper(page);
        await expect(report(page)).toBeVisible();
        await expect(main(page)).toBeHidden();
        // Landmarks are to move around on a screen, where the report never is.
        const { violations } = await new AxeBuilder({ page }).include('article').analyze();
        expect(violations).toEqual([]);
        await hidePaper(page);
      }
    });
  });
}

test('uses the role and the kind of rating that the user chose', async ({ page }) => {
  await openAt(page, workshop, 'Skills profile');
  await choice(page, 'Profile of', 'Role').selectOption({ label: 'Supervisor' });
  const profile = await printWithBrowser(page);
  expect(profile.lines).toEqual(
    expect.arrayContaining(['Role: Supervisor', 'Rating: desired', '1 skill is not rated yet.']),
  );
  // All levels up to 5, and Reporting stays without one.
  const improves = profile.lines.indexOf('Improves the procedure');
  expect(profile.lines[improves + 1]).toBe('Level: 5 Expert');
  expect(profile.lines[profile.lines.indexOf('Reporting') + 1]).toBe('Not rated yet');

  await goTo(page, 'Gap analysis');
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  const { lines } = await printWithBrowser(page);
  expect(lines).toEqual(
    expect.arrayContaining(['From: Planner, current', 'To: Supervisor, desired']),
  );
  const table = lines.indexOf('Gap for each skill');
  expectLines(page, lines.slice(table), [
    'Gap for each skill',
    'Total gap: 6 levels',
    '1 skill is not rated yet and does not count.',
    ...['Skill | Gap | From, current:', 'Planner | To, desired:', 'Supervisor | Status'],
    'Handling complaints | 3 | 2 Assisted | 5 Expert | Not met yet',
    'Planning | 1 | 3 Independent | 4 Leading | Not met yet',
    'Consulting | 0 | 4 Leading | 4 Leading | Met',
    'Reporting | not known | Not rated yet | Not rated yet | Not rated',
    'Purchasing | 0 | 0 Unfamiliar | 0 Unfamiliar | Met',
    'Managing stock | 2 | 0 Unfamiliar | 2 Assisted | Not met yet',
    'Missing learning outcomes',
    ...['Handling complaints', 'Gap 3: 2 Assisted → 5 Expert'],
    ...['Solves complaints', 'Level: 3 Independent', 'Prevents complaints', 'Level: 4 Leading'],
    ...['Improves the procedure', 'Level: 5 Expert', 'Without a level'],
    'Without a level, it is not known whether these learning outcomes are needed.',
    'Knows the house rules',
    ...['Planning', 'Gap 1: 3 Independent → 4 Leading', 'Plans for a team', 'Level: 4 Leading'],
    ...['Managing stock', 'Gap 2: 0 Unfamiliar → 2 Assisted'],
    'No learning outcomes with a level are missing for this gap.',
  ]);
});

test('draws the chart of the example in the gap report', async ({ page }) => {
  await openAt(page, workshop, 'Gap analysis');
  await showPaper(page);
  await expect(report(page).getByRole('img')).toHaveAccessibleName(/6 of 6 skills/);
  const { radius, from, to } = await readChart(page, report(page));
  // Goes on past the first axis, and stops at both sides of Reporting.
  const aroundReporting = [{ axes: [4, 5, 0, 1, 2], isClosed: false }];
  expectSide(from, radius, [2, 3, 4, null, 0, 0], 5, aroundReporting);
  expectSide(to, radius, [4, 3, 2, 3, 1, 0], 5, [{ axes: [0, 1, 2, 3, 4, 5], isClosed: true }]);
});

test('has everything on paper, also what is folded on the screen', async ({ page }) => {
  await openFile(page, workshopWithRows);
  for (const [section, skill] of [
    ['Skills profile', 'Handling complaints'],
    ['Gap analysis', 'Purchasing'],
  ] as const) {
    await goTo(page, section);
    const toggle = button(page, `Learning outcomes: ${skill}`);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(main(page)).not.toContainText('Solves complaints');
    const { lines } = await printWithBrowser(page);
    const paper = lines.join(' ');
    for (const text of ['Solves complaints', 'Places an order', 'the cause', 'opening hours'])
      expect(paper).toContain(text);
    // Printing does not unfold it.
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    expect((await printWithBrowser(page)).lines).toEqual(lines);
    await unfoldAll(main(page));
    expect((await printWithBrowser(page)).lines).toEqual(lines);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
});

test('keeps the order of the table, and leaves skills out of the chart only', async ({ page }) => {
  await openAt(page, workshop, 'Gap analysis');
  await button(page, 'Largest gap first').click();
  await button(page, 'Skills in the radar chart').click();
  for (const name of ['Planning', 'Reporting'])
    await page.getByRole('checkbox', { name }).uncheck();
  await showPaper(page);
  await expect(report(page).getByRole('table').first().getByRole('rowheader')).toHaveText([
    ...['Handling complaints', 'Purchasing', 'Planning', 'Consulting', 'Managing stock'],
    'Reporting',
  ]);
  await expect(report(page).getByRole('heading', { level: 4 })).toHaveText([
    'Handling complaints',
    'Purchasing',
  ]);
  const image = report(page).getByRole('img');
  await expect(image).toContainText('4 of 6 skills');
  await expect(image).not.toContainText('Reporting');
  await expect(report(page)).toContainText('Total gap: 3 levels');
  await hidePaper(page);

  await button(page, 'Hide all').click();
  const { lines } = await printWithBrowser(page);
  expect(lines).toContain(
    'There is no radar chart, because fewer than 3 skills are chosen for it. It needs at least 3.',
  );
  expect(lines).toContain('Reporting | not known | Not rated yet | 3 Independent | Not rated');
});

test('explains in the gap report that 2 skills are too few for a chart', async ({ page }) => {
  await openAt(
    page,
    createScale(2, [
      { current: 0, desired: 1, outcomes: [['Bakes', 1]] },
      { current: null, desired: null },
    ]),
    'Gap analysis',
  );
  const { title, lines } = await printWithBrowser(page);
  expect(title).toBe('Gap report – Untitled mapping');
  expect(lines).toContain('There is no radar chart, because it needs at least 3 skills.');
  expect(lines).toContain('Skill 0 | 1 | 0 Level 0 | 1 Level 1 | Not met yet');
  expect(lines).toContain('Skill 1 | not known | Not rated yet | Not rated yet | Not rated');
  expect(lines).toContain('Bakes');
});

test('never shows 0 when nothing is rated on both sides', async ({ page }) => {
  await openAt(
    page,
    createScale(
      6,
      Array.from({ length: 3 }, () => ({ current: null, desired: 2 })),
    ),
    'Gap analysis',
  );
  const { lines } = await printWithBrowser(page);
  expect(lines).toContain('Total gap: not known yet');
  expect(lines).toContain('No skill is rated on both sides.');
  expect(lines).toContain('Skill 0 | not known | Not rated yet | 2 Level 2 | Not rated');
  expect(lines).toContain(
    'Which learning outcomes are missing only shows once a skill is rated on both sides.',
  );
  await goTo(page, 'Skills profile');
  await choice(page, 'Profile of', 'Rating').selectOption({ label: 'Current' });
  const profile = (await printWithBrowser(page)).lines;
  expect(profile).toContain('No skill is rated yet for this choice.');
  expect(profile.filter((line) => line === 'Not rated yet')).toHaveLength(3);
  expect(profile.filter((line) => /^Level: /.test(line))).toEqual([]);
});

for (const { section, title } of [
  { section: 'Skills profile', title: 'Skills profile – Workshop' },
  { section: 'Gap analysis', title: 'Gap report – Workshop' },
]) {
  test(`prints with the button in the ${section}, and goes on afterwards`, async ({ page }) => {
    await openAt(page, workshopWithRows, section);
    const print = button(page, 'Print');
    await clickWithFocus(print);
    await expect(print).toBeFocused();
    // In Chromium this is the real window.print(): the report has to be complete before the page waits.
    const [printed] = await readPrintCalls(page);
    expect(printed?.title).toBe(title);
    expect(printed?.lines.join(' ')).toContain('Places an order');
    await printWithBrowser(page);
    expect(await readPrintCalls(page)).toEqual([printed, printed]);

    await expect(page.locator('article')).toHaveCount(0);
    await expect(page).toHaveTitle(`${section} – SkillsMap Studio`);
    // The other browsers do not print here but show the paper, and that hides the button.
    if (isChromium(page)) await expect(print).toBeFocused();
    await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
    await button(page, 'Planning').click();
    await page.getByRole('complementary').getByRole('textbox', { name: 'Name' }).fill('Schemes');
    await expect(button(page, 'Schemes')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+z');
    await expect(button(page, 'Planning')).toBeVisible();
    expectSameContent(await saveFile(page), workshopWithRows);
  });
}

test('prints once for a double click and with the keyboard', async ({ page }) => {
  await openAt(page, workshop, 'Gap analysis');
  await button(page, 'Print').dblclick();
  expect(await readPrintCalls(page)).toHaveLength(1);
  await button(page, 'Print').press('Enter');
  await button(page, 'Print').press('Space');
  await expect.poll(() => readPrintCalls(page)).toHaveLength(3);
  for (const call of await readPrintCalls(page)) expect(call?.title).toBe('Gap report – Workshop');
});

test('prints the report in a browser that starts after it goes on with the page', async ({
  page,
}) => {
  // Safari on an iPad does this: `window.print()` returns first, and the events come later.
  await page.addInitScript(() => {
    window.print = () => {};
  });
  await openAt(page, workshop, 'Gap analysis');
  await goTo(page, 'Skills');
  const choose = async (name: RegExp) => {
    await button(page, 'Export').click();
    await page.getByRole('button', { name }).click();
  };
  const expectOrdinaryPage = async () => {
    await expect(page).toHaveTitle('Skills – SkillsMap Studio');
    await expect(page.locator('article')).toHaveCount(0);
    const { title, lines } = await printWithBrowser(page);
    expect(title).toBe('Skills – SkillsMap Studio');
    expect(lines).toContain('Managing stock');
    expect(lines).not.toContain('Gap report');
  };

  await choose(/^Print gap report/);
  // The browser makes the pages again when the user chooses other paper.
  for (let time = 0; time < 2; time += 1) {
    const { title, lines } = await printWithBrowser(page);
    expect(title).toBe('Gap report – Workshop');
    expect(lines).toContain('Total gap: 3 levels');
  }
  await page.getByRole('heading', { level: 2 }).click();
  await expectOrdinaryPage();

  // Here the browser refused to print, so nothing came after the choice of the user.
  await choose(/^Print skills profile/);
  await expect(page).toHaveTitle('Skills profile – Workshop');
  await page.keyboard.press('Shift');
  await expectOrdinaryPage();
});

test('has the last change on paper, also with the panel open', async ({ page }) => {
  await openAt(page, workshop, 'Skills profile');
  await button(page, 'Purchasing').click();
  await page.getByRole('complementary').getByRole('textbox', { name: 'Name' }).fill('Buying');
  const { lines } = await printWithBrowser(page);
  expect(lines).toContain('Buying');
  expect(lines).not.toContain('Purchasing');
  expect(lines).not.toContain('Add learning outcome');
  await expect(page.getByRole('complementary')).toHaveAccessibleName('Buying');
});

test('has no report on paper for equal sides, and tells why', async ({ page }) => {
  await openAt(page, workshop, 'Gap analysis');
  await choice(page, 'To', 'Rating').selectOption({ label: 'Current' });
  await expect(button(page, 'Print')).toBeDisabled();
  const reason = 'From and To are the same now, so there is nothing to compare.';
  await expect(button(page, 'Print')).toHaveAccessibleDescription(new RegExp(`^${reason}`));
  await expect(main(page).getByText(reason)).toBeVisible();
  const { title, lines } = await printWithBrowser(page);
  expect(title).toBe('Gap analysis – SkillsMap Studio');
  expect(lines.join(' ')).toContain(reason);
  expect(lines).not.toContain('Gap report');
  await choice(page, 'To', 'Rating').selectOption({ label: 'Desired' });
  await expect(button(page, 'Print')).toBeEnabled();
});

test('has no button to print until there is something to report', async ({ page }) => {
  await startMapping(page);
  const expectNothing = async (reason: string, sections = ['Skills profile', 'Gap analysis']) => {
    for (const section of sections) {
      await goTo(page, section);
      await expect(main(page).getByText(reason)).toBeVisible();
      await expect(button(page, 'Print')).toHaveCount(0);
      const { title, lines } = await printWithBrowser(page);
      expect(title).toBe(`${section} – SkillsMap Studio`);
      expect(lines.join(' ')).toContain(reason);
    }
  };
  await expectNothing('There are no skills');
  await goTo(page, 'Skills');
  await page.getByRole('textbox', { name: 'New skill' }).fill('Baking');
  await page.keyboard.press('Enter');
  await expectNothing('There are no roles');
  await goTo(page, 'Mapping');
  await page.getByRole('textbox', { name: 'New role' }).fill('Baker');
  await page.keyboard.press('Enter');
  await expectNothing('Nothing is rated yet.', ['Gap analysis']);
  // The skills profile already shows all skills, so there it says so on paper.
  await goTo(page, 'Skills profile');
  const { lines } = await printWithBrowser(page);
  expect(lines).toContain('No skill is rated yet for this choice.');
  expect(lines.slice(-2)).toEqual(['Baking', 'Not rated yet']);
});

for (const width of [1440, 390]) {
  test(`prints only the sheet in the other parts, ${width} px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    // This gives a notice.
    await page.addInitScript(() => {
      LockManager.prototype.request = () => Promise.reject(new DOMException('', 'SecurityError'));
    });
    await openFile(page, workshop);
    const notice = 'This browser cannot tell whether the app is open in another tab.';
    await expect(page.getByText(notice)).toBeVisible();
    for (const [section, text] of [
      ['Skills', 'Handling complaints'],
      ['Mapping', 'Supervisor'],
      ['Levels', 'Independent'],
    ] as const) {
      await goTo(page, section);
      const { title, lines, pages } = await printWithBrowser(page);
      expect(title).toBe(`${section} – SkillsMap Studio`);
      expect(lines[0]).toBe('Workshop');
      expect(lines).toContain(section);
      const others = [notice, 'Gap analysis', 'Export', 'SkillsMap Studio'];
      for (const other of others) expect(lines.join(' ')).not.toContain(other);
      // From the PDF, because the name of a level is in a field.
      if (pages) {
        expect(pages.join('')).toContain(withoutSpaces(text));
        expect(pages[0]).toContain(section);
        for (const other of others) expect(pages.join('')).not.toContain(withoutSpaces(other));
      }
      await expect(page.getByRole('navigation')).toBeVisible();
      await expect(page.getByText(notice)).toBeVisible();
    }
    // The sheet is also there when the panel lies on top of it.
    await goTo(page, 'Skills');
    await button(page, 'Planning').click();
    const { lines } = await printWithBrowser(page);
    expect(lines).toEqual(expect.arrayContaining(['Workshop', 'Skills', 'Managing stock']));
    expect(lines).not.toContain('Learning outcomes');
    await expect(page.getByRole('textbox', { name: 'Description', exact: true })).toBeVisible();
  });
}

test('leaves what only works on a screen off the paper of the other parts', async ({ page }) => {
  await openFile(page, workshop);
  const sheet = main(page);
  const buttons = sheet.getByRole('button');
  const names = workshop.skills.map(({ name }) => name);
  const roles = workshop.roles.map(({ name }) => name);

  await goTo(page, 'Skills');
  await expect(button(page, 'Add')).toBeVisible();
  await showPaper(page);
  await expect(buttons).toHaveText(names);
  await expect(sheet.getByRole('textbox')).toHaveCount(1);
  await expect(sheet.getByRole('textbox', { name: 'Title of the mapping' })).toHaveValue(
    'Workshop',
  );
  expect((await printWithBrowser(page)).lines.join(' ')).not.toMatch(/description|New skill|Add/i);
  await hidePaper(page);

  // A description that is there stays.
  await page.getByRole('textbox', { name: 'Description of the mapping' }).fill('For the bakery');
  await showPaper(page);
  await expect(page.getByRole('textbox', { name: 'Description of the mapping' })).toBeVisible();
  await hidePaper(page);

  await goTo(page, 'Mapping');
  await button(page, 'Roles (2)').click();
  await showPaper(page);
  await expect(buttons).toHaveText(['Roles (2)', ...names]);
  await expect(button(page, 'Roles (2)').locator('svg')).toBeHidden();
  await expect(sheet.getByRole('combobox')).toHaveCount(2 * roles.length * names.length);
  for (const role of roles) {
    const fields = sheet.getByRole('group', { name: role, exact: true });
    await expect(fields.getByRole('textbox', { name: 'Name' })).toHaveValue(role);
  }
  await expect(sheet.getByRole('textbox', { name: 'New role' })).toBeHidden();
  await hidePaper(page);

  await goTo(page, 'Levels');
  await showPaper(page);
  await expect(buttons).toHaveCount(0);
  await expect(sheet.getByRole('textbox', { name: 'New level' })).toBeHidden();
  await expect(sheet.getByRole('combobox')).toHaveCount(0);
  const levels = sheet.getByRole('listitem');
  await expect(levels).toHaveCount(workshop.levels.length);
  await expect(levels.first().getByRole('heading')).toHaveText('5 Expert');
  await hidePaper(page);

  await editLevels(page);
  await showPaper(page);
  await expect(buttons).toHaveCount(0);
  await expect(sheet.getByRole('textbox', { name: 'New level' })).toBeHidden();
  await expect(sheet.getByRole('combobox')).toHaveCount(0);
  await expect(levels.first().getByRole('textbox', { name: 'Name' })).toHaveValue('Expert');
  await hidePaper(page);

  // Without a report, the choices and the reason stay.
  await goTo(page, 'Gap analysis');
  await choice(page, 'To', 'Rating').selectOption({ label: 'Current' });
  await showPaper(page);
  await expect(buttons).toHaveCount(0);
  await expect(sheet.getByRole('combobox')).toHaveCount(4);
  await expect(sheet.getByText('From and To are the same now')).toBeVisible();
});

test('gives the same pages from a phone', async ({ page }) => {
  await openAt(page, workshopWithRows, 'Gap analysis');
  const pages = await printPages(page);
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await printPages(page)).toEqual(pages);
});

test('shows HTML on paper as text', async ({ page }) => {
  const markup = '<img src=x onerror=alert(1)>';
  let alerts = 0;
  page.on('dialog', (alert) => {
    alerts += 1;
    void alert.dismiss();
  });
  await openAt(
    page,
    {
      ...workshopWithRows,
      title: markup,
      levels: workshop.levels.map((level) => ({ ...level, name: markup })),
      roles: workshop.roles.map((role) => ({ ...role, name: markup })),
      skills: workshopWithRows.skills.map((skill) => ({
        ...skill,
        name: markup,
        outcomes: skill.outcomes.map((outcome) => ({ ...outcome, title: markup })),
      })),
    },
    'Skills profile',
  );
  for (const [section, name] of [
    ['Skills profile', 'Skills profile'],
    ['Gap analysis', 'Gap report'],
  ] as const) {
    await goTo(page, section);
    const { title, lines } = await printWithBrowser(page);
    expect(title).toBe(`${name} – ${markup}`);
    expect(lines[0]).toBe(markup);
    // Two roles with the same name have a number, as in the choices.
    expect(lines.join(' ')).toContain(`${markup} (1)`);
  }
  expect(alerts).toBe(0);
});

test('repeats the headers of a table on every page', async ({ page }) => {
  const names = Array.from({ length: 60 }, (_, index) => `Skill ${index}`);
  const long = createScale(
    6,
    names.map((_, index) => ({
      current: index % 6,
      desired: 5,
      outcomes: index === 1 ? [['Knows it all', 3]] : [],
    })),
  );
  const rows = Array.from({ length: limits.rowsPerOutcome }, (_, index) =>
    createRow(700 + index, 'responsibility', { verb: 'Does', object: `task ${index}.` }),
  );
  await openAt(
    page,
    {
      ...long,
      skills: long.skills.map((skill) => ({
        ...skill,
        outcomes: skill.outcomes.map((outcome) => ({ ...outcome, rows })),
      })),
    },
    'Gap analysis',
  );
  const pages = await printPages(page);
  const header = 'SkillGapFrom,current:RoleATo,desired:RoleAStatus';
  const status = /Notmetyet|Met(?!i)/;
  const withTable = pages.filter((text) => status.test(text));
  expect(withTable.length).toBeGreaterThan(1);
  for (const text of withTable) expect(text.split(header)).toHaveLength(2);
  // The learning outcome is longer than a page. Its headers come back as well.
  const withRows = pages.filter((text) => /Doestask\d+\./.test(text));
  expect(withRows.length).toBeGreaterThan(1);
  for (const text of withRows) expect(text.split('TypeVerbObject')).toHaveLength(2);
  // Every row is there, and its sentence is on the same page.
  for (const index of rows.keys()) {
    const sentence = `RDoestask${index}.Doestask${index}.`;
    expect(pages.filter((text) => text.includes(sentence))).toHaveLength(1);
  }
});

test('keeps a learning outcome on one page, and a heading with what follows', async ({ page }) => {
  // Different lengths, so that the pages end at many different places.
  const plans = Array.from({ length: 40 }, () => ({ current: 0, desired: 5 }));
  const scale = createScale(6, plans);
  await openAt(
    page,
    {
      ...scale,
      skills: scale.skills.map((skill, index) => ({
        ...skill,
        outcomes: Array.from({ length: 1 + (index % 3) }, (_, number) => ({
          id: testId(20_000 + 100 * index + number),
          title: `Start ${index}/${number}.`,
          levelId: number === 2 ? null : (scale.levels[1 + number]?.id ?? null),
          rows: Array.from({ length: (index * 7 + number) % 6 }, (_row, row) =>
            createRow(30_000 + 1000 * index + 10 * number + row, 'skill', {
              verb: 'Does',
              object: `step ${index}/${number}/${row}.`,
            }),
          ),
        })),
      })),
    },
    'Skills profile',
  );
  for (const section of ['Skills profile', 'Gap analysis']) {
    await goTo(page, section);
    const pages = await printPages(page);
    expect(pages.length).toBeGreaterThan(5);
    for (const [index, { name }] of scale.skills.entries()) {
      for (let number = 0; number < 1 + (index % 3); number += 1) {
        const text = pages.filter((content) => content.includes(`Start${index}/${number}.`));
        expect(text).toHaveLength(1);
        for (let row = 0; row < (index * 7 + number) % 6; row += 1) {
          expect(text[0]).toContain(`step${index}/${number}/${row}.`);
        }
        // The name of the skill is on the page of its first learning outcome.
        const heading =
          section === 'Skills profile' ? `${name}Level:5Level5` : `${name}Gap5:0Level0`;
        if (number === 0) expect(text[0]).toContain(withoutSpaces(heading));
      }
    }
    // Nothing is almost empty, except perhaps the last page.
    for (const text of pages.slice(0, -1)) expect(text.length).toBeGreaterThan(200);
  }
});

for (const { text, current, desired, summary } of [
  {
    text: 'there are no learning outcomes',
    current: 0,
    desired: 3,
    summary: 'Level: 3 Level 3 This skill has no learning outcomes yet.',
  },
  { text: 'it is not rated', current: null, desired: null, summary: 'Not rated yet' },
]) {
  test(`keeps the name of a skill with the text that ${text}`, async ({ page }) => {
    const plans = Array.from({ length: 60 }, () => ({ current, desired }));
    await openAt(page, createScale(6, plans), 'Skills profile');
    const pages = await printPages(page);
    expect(pages.length).toBeGreaterThan(2);
    // Divided over two pages, the name with the text is on neither of them.
    const divided = plans
      .map((_, index) => withoutSpaces(`Skill ${index}${summary}`))
      .filter((whole) => !pages.some((content) => content.includes(whole)));
    expect(divided).toEqual([]);
  });
}

for (const { text, outcomes, wholes } of [
  { text: 'no learning outcomes are missing', outcomes: [], wholes: [] },
  {
    text: 'only learning outcomes without a level are left',
    outcomes: [['Bakes', null]] as [string, null][],
    wholes: [
      'Without a level Without a level, it is not known whether these learning outcomes are needed. Bakes',
    ],
  },
]) {
  test(`keeps the name of a skill in the gap report with the text that ${text}`, async ({
    page,
  }) => {
    const plans = Array.from({ length: limits.skills }, () => ({
      current: 0,
      desired: 3,
      outcomes,
    }));
    const scale = createScale(6, plans);
    // Different heights, so that the pages end at many different places.
    const skills = scale.skills.map((skill, index) => ({
      ...skill,
      name: `${skill.name}${' and more'.repeat((index % 7) * 3)}.`,
    }));
    await openAt(page, { ...scale, skills }, 'Gap analysis');
    // Whether the arrow between the levels is in the text of the PDF depends on the fonts of the computer.
    const names = skills.map(({ name }) =>
      withoutSpaces(
        `${name} Gap 3: 0 Level 0 3 Level 3 No learning outcomes with a level are missing for this gap.`,
      ),
    );
    // One more line above it moves everything, so that the pages end at other places.
    for (const lines of [1, 2, 3, 4]) {
      await makeTitle(page, lines);
      const pages = (await printPages(page)).map((content) => content.replaceAll('→', ''));
      expect(pages.length).toBeGreaterThan(3);
      expect(names.filter((name) => !pages.some((content) => content.includes(name)))).toEqual([]);
      for (const whole of wholes) {
        // Divided over two pages, one of the skills does not have it.
        expect(pages.join('|').split(withoutSpaces(whole))).toHaveLength(plans.length + 1);
      }
    }
  });
}

test('keeps the heading and the totals with the start of the table', async ({ page }) => {
  const plans = Array.from({ length: 12 }, () => ({ current: 0, desired: 3 }));
  await openAt(page, createScale(6, plans), 'Gap analysis');
  for (const lines of [1, 2, 3, 4]) {
    await makeTitle(page, lines);
    const pages = await printPages(page);
    const start = pages.find((content) => content.includes('Gapforeachskill'));
    expect(start).toMatch(/Gapforeachskill.*SkillGapFrom,current:.*Skill030Level0/s);
  }
});

for (const [skillLength, roleLength] of [
  [80, 45],
  [160, 90],
] as const) {
  test(`keeps the heading with the start of the table with names of ${skillLength}`, async ({
    page,
  }) => {
    const plans = Array.from({ length: 3 }, () => ({ current: 0, desired: 3 }));
    const map = createScale(6, plans);
    const lengthen = <Item extends { name: string }>(item: Item, length: number) => ({
      ...item,
      name: `${item.name} ${'long '.repeat(length / 5)}`,
    });
    const skills = map.skills.map((skill) => lengthen(skill, skillLength));
    const roles = map.roles.map((role) => lengthen(role, roleLength));
    await openAt(page, { ...map, skills, roles }, 'Gap analysis');
    for (const lines of [1, 2, 3, 4]) {
      await makeTitle(page, lines);
      const pages = await printPages(page);
      const start = pages.find((content) => content.includes('Gapforeachskill'));
      expect(start).toMatch(/Gapforeachskill.*SkillGapFrom,current:.*Skill0long/s);
    }
  });
}

test('prints the largest mapping', async ({ page }) => {
  test.slow();
  await downloadRoute.prepare(page);
  const plans = Array.from({ length: limits.skills }, (_, index) => ({
    current: index % limits.levels,
    desired: limits.levels - 1,
    outcomes: [[`Outcome ${index}`, limits.levels - 1] as [string, number]],
  }));
  await openAt(page, createScale(limits.levels, plans), 'Gap analysis');
  const { lines, pages } = await printWithBrowser(page);
  const text = pages?.join('') ?? withoutSpaces(lines.join('').replaceAll('|', ''));
  expect(text).toContain('Skill1999');
  expect(text).toContain('Outcome199');
  await expect(page.locator('article')).toHaveCount(0);
  await goTo(page, 'Skills profile');
  await button(page, 'Print').click();
  expect((await readPrintCalls(page)).at(-1)?.lines.join(' ')).toContain('Outcome 199');
});
