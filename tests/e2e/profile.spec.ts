import { expect, type Page, test as base } from '@playwright/test';
import { testId } from '../../src/core/fixtures/bakery';
import { createScale } from '../../src/core/fixtures/scale';
import { workshop, workshopIds, workshopLevelId } from '../../src/core/fixtures/workshop';
import { limits } from '../../src/core/limits';
import type { SkillsMap } from '../../src/core/schema';
import {
  downloadRoute,
  expectAccessible,
  expectSameContent,
  measureOverflow,
  openFile,
  pressTab,
  readAutosave,
  reloadPage,
  saveFile,
  startMapping,
  tabTo,
  unfoldAll,
} from './helpers';
import { workshopWithRows } from './printing';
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

const markup = '<img src=x onerror=alert(1)>';
const long = 'Onderhoudswerkzaamhedencoördinatie'.repeat(6).slice(0, limits.nameLength);

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const choice = (page: Page, name: 'Role' | 'Rating') =>
  page
    .getByRole('group', { name: 'Profile of', exact: true })
    .getByRole('combobox', { name, exact: true });
/** What screen readers announce when the choices change. */
const summary = (page: Page) => main(page).getByRole('status').first();
const chart = (page: Page) => main(page).getByRole('img');
/** What people see in the image, without its description for screen readers. */
const inChart = (page: Page, text: string | RegExp) =>
  chart(page).getByText(text, { exact: true }).and(page.locator('text'));
const chooser = (page: Page) => button(page, 'Skills in the radar chart');
const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
const panel = (page: Page) => page.getByRole('complementary');
const fold = (page: Page, skill: string) => button(page, `Learning outcomes: ${skill}`);
const item = (page: Page, skill: string) =>
  main(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 4, name: skill, exact: true }) });
const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');
const redo = (page: Page) => page.keyboard.press('ControlOrMeta+Shift+z');

async function goTo(page: Page, section: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: section, exact: true }).click();
  await page.getByRole('heading', { level: 2, name: section, exact: true }).waitFor();
}

async function openProfile(page: Page, map: SkillsMap): Promise<void> {
  await openFile(page, map);
  await goTo(page, 'Skills profile');
}

async function expectChoice(page: Page, role: string, rating: string): Promise<void> {
  await expect(choice(page, 'Role').getByRole('option', { selected: true })).toHaveText(role);
  await expect(choice(page, 'Rating').getByRole('option', { selected: true })).toHaveText(rating);
}

/** Unfolds every skill and checks the whole text for each, so that nothing too much is there either. */
async function expectProfile(page: Page, skills: Record<string, string>): Promise<void> {
  await expect(main(page).getByRole('heading', { level: 4 })).toHaveText(Object.keys(skills));
  await unfoldAll(main(page));
  for (const [name, text] of Object.entries(skills)) {
    await expect(item(page, name)).toHaveText(`${name} ${text}`, { useInnerText: true });
  }
}

const none = 'This skill has no learning outcomes up to and including this level.';
const noneAtAll = 'This skill has no learning outcomes yet.';
const withoutLevel =
  'Without a level Without a level, it is not known whether these learning outcomes belong to ' +
  'this profile. Knows the house rules';
const records = 'Records complaints Level: 2 Assisted';

/** Calculated by hand from the table in docs/plannen/mijlpaal-5.md. */
const plannerDesired = {
  'Handling complaints':
    `Level: 4 Leading ${records} Solves complaints Level: 3 Independent ` +
    `Prevents complaints Level: 4 Leading ${withoutLevel}`,
  Planning: `Level: 3 Independent ${none}`,
  Consulting: `Level: 2 Assisted ${none}`,
  Reporting: 'Level: 3 Independent Fills in a report Level: 1 Aware',
  Purchasing: 'Level: 1 Aware Places an order Level: 1 Aware',
  'Managing stock': `Level: 0 Unfamiliar ${noneAtAll}`,
};
const plannerCurrent = {
  'Handling complaints': `Level: 2 Assisted ${records} ${withoutLevel}`,
  Planning: `Level: 3 Independent ${none}`,
  Consulting: 'Level: 4 Leading Leads a meeting Level: 3 Independent',
  Reporting: 'Not rated yet',
  Purchasing: `Level: 0 Unfamiliar ${none}`,
  'Managing stock': `Level: 0 Unfamiliar ${noneAtAll}`,
};
const supervisorDesired = {
  'Handling complaints':
    `Level: 5 Expert ${records} Solves complaints Level: 3 Independent ` +
    `Prevents complaints Level: 4 Leading Improves the procedure Level: 5 Expert ${withoutLevel}`,
  Planning: 'Level: 4 Leading Plans for a team Level: 4 Leading',
  Consulting: 'Level: 4 Leading Leads a meeting Level: 3 Independent',
  Reporting: 'Not rated yet',
  Purchasing: `Level: 0 Unfamiliar ${none}`,
  'Managing stock': `Level: 2 Assisted ${noneAtAll}`,
};
const ranks = {
  plannerDesired: [4, 3, 2, 3, 1, 0],
  plannerCurrent: [2, 3, 4, null, 0, 0],
};
const around = [{ axes: [0, 1, 2, 3, 4, 5], isClosed: true }];
/** Goes on past the first axis, and stops at both sides of Reporting. */
const aroundReporting = [{ axes: [4, 5, 0, 1, 2], isClosed: false }];
const chooseLevels = 'Choose levels under Mapping.';

test('shows the desired profile of the first role, as calculated by hand', async ({ page }) => {
  await openProfile(page, workshop);
  await expectChoice(page, 'Planner', 'Desired');
  await expect(summary(page)).toHaveText('Profile of Planner, desired All skills are rated.', {
    useInnerText: true,
  });
  await expectProfile(page, plannerDesired);
});

test('shows the current profile, where not rated differs from level 0', async ({ page }) => {
  await openProfile(page, workshop);
  await choice(page, 'Rating').selectOption({ label: 'Current' });
  await expect(summary(page)).toHaveText(
    `Profile of Planner, current 1 skill is not rated yet. ${chooseLevels}`,
    { useInnerText: true },
  );
  await expectProfile(page, plannerCurrent);
  await expect(item(page, 'Reporting')).not.toContainText(/\d|Unfamiliar|learning outcomes/);
  // There is nothing to fold.
  await expect(item(page, 'Reporting').getByRole('button')).toHaveCount(1);
  await expect(item(page, 'Purchasing').getByRole('button')).toHaveCount(2);
});

test('keeps the kind of rating with another role', async ({ page }) => {
  await openProfile(page, workshop);
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await expectChoice(page, 'Supervisor', 'Desired');
  await expectProfile(page, supervisorDesired);
  await choice(page, 'Role').selectOption({ label: 'Planner' });
  await choice(page, 'Rating').selectOption({ label: 'Current' });
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await expectChoice(page, 'Supervisor', 'Current');
  await expect(summary(page)).toHaveText(
    'Profile of Supervisor, current No skill is rated yet for this choice. ' + chooseLevels,
    { useInnerText: true },
  );
  await expectProfile(
    page,
    Object.fromEntries(workshop.skills.map(({ name }) => [name, 'Not rated yet'])),
  );
  await expect(inChart(page, 'not rated yet')).toHaveCount(6);
  const { from, to } = await readChart(page);
  for (const { lines, markers } of [from, to]) {
    expect(lines).toEqual([]);
    expect(markers).toEqual([]);
  }
  await expectAccessible(page);
  await choice(page, 'Role').selectOption({ label: 'Planner' });
  await expectChoice(page, 'Planner', 'Current');
  await expectProfile(page, plannerCurrent);
});

test('keeps the choices out of the document, until another one opens', async ({ page }) => {
  await openProfile(page, workshop);
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await choice(page, 'Rating').selectOption({ label: 'Current' });
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), workshop);
  const readKept = async () => String(JSON.stringify(await readAutosave(page)));
  await expect.poll(readKept).toContain('Workshop');
  expect(await readKept()).not.toMatch(/profile|choice|hidden|fold/i);
  for (const section of ['Skills', 'Mapping', 'Gap analysis', 'Levels']) {
    await goTo(page, section);
    await goTo(page, 'Skills profile');
    await expectChoice(page, 'Supervisor', 'Current');
  }

  // Another document, where the same roles exist
  const other = { ...workshop, id: testId(500_001), title: 'Other workshop' };
  await button(page, 'Menu').click();
  await downloadRoute.open(page, JSON.stringify(other), () => button(page, 'Open').click());
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Other workshop');
  await goTo(page, 'Skills profile');
  await expectChoice(page, 'Planner', 'Desired');
  await expectProfile(page, plannerDesired);
});

test('starts with the standard choices again after a refresh, with the same work', async ({
  page,
}) => {
  await openProfile(page, workshop);
  await expect.poll(async () => JSON.stringify(await readAutosave(page))).toContain('Workshop');
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await fold(page, 'Planning').click();
  await reloadPage(page);
  await expectChoice(page, 'Planner', 'Desired');
  await expect(fold(page, 'Planning')).toHaveAttribute('aria-expanded', 'false');
  await expectProfile(page, plannerDesired);
});

test('has its own choices, apart from the gap analysis', async ({ page }) => {
  await openProfile(page, workshop);
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await goTo(page, 'Gap analysis');
  await expect(main(page).getByRole('status').first()).toContainText('To: Planner, desired.');
  await page
    .getByRole('group', { name: 'From', exact: true })
    .getByRole('combobox', { name: 'Rating', exact: true })
    .selectOption({ label: 'Desired' });
  await goTo(page, 'Skills profile');
  await expectChoice(page, 'Supervisor', 'Desired');
});

test('continues with the first role when the chosen one is removed', async ({ page }) => {
  await openProfile(page, workshop);
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await goTo(page, 'Mapping');
  await page.getByRole('button', { name: 'Roles (2)' }).click();
  await button(page, 'Remove: Supervisor').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await goTo(page, 'Skills profile');
  await expectChoice(page, 'Planner', 'Desired');
  await expect(choice(page, 'Role').getByRole('option')).toHaveText(['Planner']);

  await undo(page);
  await expectChoice(page, 'Planner', 'Desired');
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await expectProfile(page, supervisorDesired);
  await choice(page, 'Role').focus();
  await redo(page);
  await expectChoice(page, 'Planner', 'Desired');
  await expect(choice(page, 'Role')).toBeFocused();
});

test('draws one line, with only that line in the legend', async ({ page }) => {
  await openProfile(page, workshop);
  const desired = await readChart(page);
  expectSide(desired.to, desired.radius, ranks.plannerDesired, 5, around);
  expect(desired.from).toEqual({ lines: [], markers: [] });
  await expect(inChart(page, 'Desired: Planner')).toHaveCount(1);
  await expect(inChart(page, /current|from|to,/i)).toHaveCount(0);
  await expect(inChart(page, 'not rated yet')).toHaveCount(0);
  await expect(chart(page)).toHaveAccessibleName(/Workshop.*Desired: Planner/);
  // Nothing in the whole image has the look of the other line, so neither does the legend.
  // The texts and the edge of the orange line have the same dark blue as the dashed line.
  const from = '[stroke="#102a4f"][stroke-dasharray], polygon[fill="#102a4f"]';
  const to = '[stroke="#ff6a13"], [fill="#ff6a13"]';
  const having = (look: string) => chart(page).locator(look).count();
  expect(await having(from)).toBe(0);
  expect(await having(to)).toBeGreaterThan(0);

  await choice(page, 'Rating').selectOption({ label: 'Current' });
  await expect(inChart(page, 'Current: Planner')).toHaveCount(1);
  const current = await readChart(page);
  expectSide(current.from, current.radius, ranks.plannerCurrent, 5, aroundReporting);
  expect(current.to).toEqual({ lines: [], markers: [] });
  await expect(inChart(page, /desired|from|to,/i)).toHaveCount(0);
  await expect(inChart(page, 'not rated yet')).toHaveCount(1);
  expect(await having(from)).toBeGreaterThan(0);
  expect(await having(to)).toBe(0);
  for (const [rank, { name }] of workshop.levels.entries()) {
    await expect(inChart(page, `${rank} ${name}`)).toHaveCount(1);
  }
  // Images are for the gap analysis.
  await expect(page.getByRole('button', { name: /Download/ })).toHaveCount(0);
});

test('leaves skills out of the charts of both parts, but not out of the list', async ({ page }) => {
  await openProfile(page, workshop);
  await chooser(page).click();
  await checkbox(page, 'Reporting').uncheck();
  await checkbox(page, 'Planning').uncheck();
  await expect(inChart(page, '4 of 6 skills')).toHaveCount(1);
  const { radius, to } = await readChart(page);
  expectSide(to, radius, [4, 2, 1, 0], 5, [{ axes: [0, 1, 2, 3], isClosed: true }]);
  await expectProfile(page, plannerDesired);

  await goTo(page, 'Gap analysis');
  await expect(inChart(page, '4 of 6 skills')).toHaveCount(1);
  await expect(inChart(page, 'Planning')).toHaveCount(0);
  await expect(main(page).getByRole('rowheader')).toHaveCount(6);
  await chooser(page).click();
  await expect(checkbox(page, 'Planning')).not.toBeChecked();
  await checkbox(page, 'Planning').check();
  await goTo(page, 'Skills profile');
  await expect(inChart(page, '5 of 6 skills')).toHaveCount(1);
  await expect(inChart(page, 'Planning')).toHaveCount(1);

  await chooser(page).click();
  await button(page, 'Hide all').click();
  await expect(chart(page)).toHaveCount(0);
  await expect(main(page)).toContainText('needs at least 3 skills. Choose below');
  await expectProfile(page, plannerDesired);
  await expectAccessible(page);
  await button(page, 'Show all').click();
  const whole = await readChart(page);
  expectSide(whole.to, whole.radius, ranks.plannerDesired, 5, around);
});

test('explains that a mapping with 2 skills is too small for a chart', async ({ page }) => {
  await openProfile(
    page,
    createScale(6, [
      { current: 1, desired: 2, outcomes: [['Bakes', 2]] },
      { current: null, desired: null },
    ]),
  );
  await expect(chart(page)).toHaveCount(0);
  await expect(main(page)).toContainText(
    'A radar chart needs at least 3 skills. The list does show the levels.',
  );
  await expect(chooser(page)).toHaveCount(0);
  await expectProfile(page, {
    'Skill 0': 'Level: 2 Level 2 Bakes Level: 2 Level 2',
    'Skill 1': 'Not rated yet',
  });
  await expectAccessible(page);
});

test('opens a skill to edit, follows every change, and undoes it', async ({ page }) => {
  await openProfile(page, workshop);
  const skill = button(page, 'Planning');
  await skill.click();
  await expect(panel(page)).toHaveAccessibleName('Planning');
  await expect(skill).toHaveAttribute('aria-current', 'true');
  await unfoldAll(item(page, 'Planning'));
  await unfoldAll(panel(page));
  const level = panel(page).getByRole('combobox', { name: 'Level', exact: true });
  await level.selectOption({ label: '3 Independent' });
  await expect(item(page, 'Planning')).toHaveText(
    'Planning Level: 3 Independent Plans for a team Level: 3 Independent',
    { useInnerText: true },
  );
  await level.selectOption({ label: 'No level' });
  await expect(item(page, 'Planning')).toContainText(`${none} Without a level`, {
    useInnerText: true,
  });
  await expect(item(page, 'Planning')).toContainText('Plans for a team');
  await level.selectOption({ label: '2 Assisted' });
  await panel(page).getByRole('textbox', { name: 'Title', exact: true }).fill('Plans ahead');
  await expect(item(page, 'Planning')).toContainText('Plans ahead Level: 2 Assisted', {
    useInnerText: true,
  });
  await panel(page).getByRole('textbox', { name: 'Name', exact: true }).fill('Scheduling');
  await expect(button(page, 'Scheduling')).toBeVisible();
  await expect(inChart(page, 'Scheduling')).toHaveCount(1);
  await panel(page).getByRole('button', { name: 'Close' }).click();
  await expect(panel(page)).toBeHidden();
  await expect(button(page, 'Scheduling')).toBeFocused();

  // The name, the title and three levels
  await undo(page);
  await expect(button(page, 'Planning')).toBeFocused();
  for (let step = 0; step < 4; step += 1) await undo(page);
  await expectProfile(page, plannerDesired);
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), workshop);
});

test('follows the mapping, and undo keeps the focus in the sheet', async ({ page }) => {
  await openFile(page, workshop);
  await goTo(page, 'Mapping');
  await page
    .getByRole('combobox', { name: 'Reporting, Planner, current', exact: true })
    .selectOption({ label: '0 Unfamiliar' });
  await goTo(page, 'Skills profile');
  await choice(page, 'Rating').selectOption({ label: 'Current' });
  await unfoldAll(item(page, 'Reporting'));
  await expect(item(page, 'Reporting')).toHaveText(`Reporting Level: 0 Unfamiliar ${none}`, {
    useInnerText: true,
  });
  await expect(summary(page)).toContainText('All skills are rated.');
  // This button disappears with the rating.
  await fold(page, 'Reporting').focus();
  await undo(page);
  await expectProfile(page, plannerCurrent);
  await expect(page.locator('body')).not.toBeFocused();
  await redo(page);
  await expect(summary(page)).toContainText('All skills are rated.');
});

test('moves the focus to the name when undo takes away the button to fold', async ({ page }) => {
  await openFile(page, workshop);
  await goTo(page, 'Mapping');
  await page
    .getByRole('combobox', { name: 'Reporting, Planner, current', exact: true })
    .selectOption({ label: '3 Independent' });
  await goTo(page, 'Skills profile');
  await choice(page, 'Rating').selectOption({ label: 'Current' });
  await fold(page, 'Reporting').focus();
  await undo(page);
  await expect(fold(page, 'Reporting')).toHaveCount(0);
  await expect(button(page, 'Reporting')).toBeFocused();
});

test('explains step by step what is needed first', async ({ page }) => {
  await startMapping(page, '#profile');
  await expect(main(page)).toContainText('There are no skills yet.');
  await expect(main(page)).toContainText('There are no roles yet.');
  await expect(main(page).getByRole('combobox')).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Add them under Skills' }).click();
  await page.getByRole('textbox', { name: 'New skill' }).fill('Baking');
  await page.keyboard.press('Enter');
  await goTo(page, 'Skills profile');
  await expect(main(page)).not.toContainText('There are no skills');
  await page.getByRole('link', { name: 'Add them under Mapping' }).click();
  await page.getByRole('textbox', { name: 'New role' }).fill('Baker');
  await page.keyboard.press('Enter');
  await goTo(page, 'Skills profile');
  await expect(main(page)).not.toContainText('There are no');
  await expectChoice(page, 'Baker', 'Desired');
  await expect(summary(page)).toHaveText(
    `Profile of Baker, desired No skill is rated yet for this choice. ${chooseLevels}`,
    { useInnerText: true },
  );
  await expectProfile(page, { Baking: 'Not rated yet' });
  await expectAccessible(page);
  await page.getByRole('link', { name: 'Choose levels under Mapping' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Mapping' })).toBeVisible();
});

for (const { section, skill, outcome, summaryText } of [
  {
    section: 'Skills profile',
    skill: 'Handling complaints',
    outcome: 'Records complaints',
    summaryText: 'Level: 4 Leading',
  },
  {
    section: 'Gap analysis',
    skill: 'Handling complaints',
    outcome: 'Solves complaints',
    summaryText: 'Gap 2: 2 Assisted → 4 Leading',
  },
]) {
  test(`folds the learning outcomes of one skill in the ${section}`, async ({ page }) => {
    await openFile(page, workshop);
    await goTo(page, section);
    await fold(page, 'Purchasing').click();
    const other = item(page, 'Purchasing').getByText('Places an order');
    const content = item(page, skill).getByText(outcome, { exact: true });
    const toggle = fold(page, skill);
    const expectOpen = async () => {
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(content).toBeVisible();
      await expect(item(page, skill)).toContainText('Knows the house rules');
    };
    const expectFolded = async () => {
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      // The name and the level stay.
      await expect(item(page, skill)).toHaveText(`${skill} ${summaryText}`, { useInnerText: true });
      await expect(other).toBeVisible();
    };
    await expectFolded();
    await toggle.click();
    await expectOpen();
    await expectAccessible(page);
    await toggle.click();
    await expectFolded();
    await expectAccessible(page);
    // Not dblclick(): at the end of the page, folding moves the button away from the mouse.
    await toggle.click();
    await toggle.click();
    await expectFolded();

    // The same with only the keyboard
    await page.getByRole('heading', { level: 2 }).click();
    await tabTo(page, toggle);
    await page.keyboard.press('Enter');
    await expectOpen();
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Space');
    await expectFolded();
    await page.keyboard.press('Space');
    await expectOpen();
    await expect(toggle).toBeFocused();
    await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
    expectSameContent(await saveFile(page), workshop);
  });
}

test('keeps a skill unfolded with another role, a change and another order', async ({ page }) => {
  await openProfile(page, workshop);
  await fold(page, 'Planning').click();
  await choice(page, 'Role').selectOption({ label: 'Supervisor' });
  await expect(item(page, 'Planning')).toHaveText(
    'Planning Level: 4 Leading Plans for a team Level: 4 Leading',
    { useInnerText: true },
  );
  await expect(fold(page, 'Handling complaints')).toHaveAttribute('aria-expanded', 'false');
  await button(page, 'Planning').click();
  await unfoldAll(panel(page));
  await panel(page).getByRole('textbox', { name: 'Title', exact: true }).fill('Plans ahead');
  await expect(fold(page, 'Planning')).toHaveAttribute('aria-expanded', 'true');
  await expect(item(page, 'Planning')).toContainText('Plans ahead');

  await goTo(page, 'Gap analysis');
  await fold(page, 'Purchasing').click();
  await button(page, 'Largest gap first').click();
  await expect(fold(page, 'Purchasing')).toHaveAttribute('aria-expanded', 'true');
  await expect(fold(page, 'Handling complaints')).toHaveAttribute('aria-expanded', 'false');
});

test('works with only the keyboard', async ({ page }) => {
  await openFile(page, workshop);
  // Not with a click: after that, Shift+Tab never leaves a link or button in WebKit on Linux, on any
  // site. Safari does not have this problem.
  await page.getByRole('link', { name: 'Skills profile', exact: true }).press('Enter');
  await expect(summary(page)).toBeAttached();
  await choice(page, 'Rating').selectOption({ label: 'Current' });
  await tabTo(page, choice(page, 'Role'), 'Shift+Tab');
  for (const field of [
    choice(page, 'Rating'),
    page.getByRole('link', { name: 'Choose levels under Mapping' }),
    button(page, 'Print'),
    fold(page, 'Handling complaints'),
    button(page, 'Handling complaints'),
    fold(page, 'Planning'),
    button(page, 'Planning'),
    fold(page, 'Consulting'),
    button(page, 'Consulting'),
    button(page, 'Reporting'),
  ]) {
    await pressTab(page);
    await expect(field).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(panel(page)).toHaveAccessibleName('Reporting');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Reporting')).toBeFocused();
  // Next to the panel the chart scrolls, and that takes a place in the order until the next drawing.
  await expect(page.getByRole('group', { name: 'Radar chart, scrolls sideways' })).toHaveCount(0);
  for (const field of [
    fold(page, 'Purchasing'),
    button(page, 'Purchasing'),
    fold(page, 'Managing stock'),
    button(page, 'Managing stock'),
    // The chart comes last, also where it stands next to the list.
    chooser(page),
  ]) {
    await pressTab(page);
    await expect(field).toBeFocused();
  }
  await tabTo(page, choice(page, 'Role'), 'Shift+Tab');
  await page.keyboard.type('Sup');
  await expectChoice(page, 'Supervisor', 'Current');
  await expect(choice(page, 'Role')).toBeFocused();
});

test('shows HTML in names, titles and rows as text', async ({ page }) => {
  let alerts = 0;
  page.on('dialog', (alert) => {
    alerts += 1;
    void alert.dismiss();
  });
  await openProfile(page, {
    ...workshop,
    title: markup,
    levels: workshop.levels.map((level) => ({ ...level, name: markup })),
    roles: workshop.roles.map((role) => ({ ...role, name: markup })),
    skills: workshop.skills.map((skill) =>
      skill.id === workshopIds.purchasing
        ? {
            ...skill,
            name: markup,
            outcomes: skill.outcomes.map((outcome) => ({
              ...outcome,
              title: markup,
              rows: [
                {
                  id: testId(700_001),
                  type: 'skill' as const,
                  verb: markup,
                  object: '',
                  preposition: '',
                  context: '',
                  verbParticle: '',
                  requirement: '',
                },
              ],
            })),
          }
        : skill,
    ),
  });
  // Two roles with the same name have a number.
  await expect(summary(page)).toContainText(`Profile of ${markup} (1), desired`);
  // The skill, its level, the title, its level, the verb and the sentence
  await unfoldAll(item(page, markup));
  await expect(item(page, markup)).toContainText(markup);
  expect((await item(page, markup).innerText()).split(markup)).toHaveLength(7);
  await expect(chart(page).locator('title')).toHaveText(markup);
  await fold(page, markup).click();
  expect((await item(page, markup).innerText()).split(markup)).toHaveLength(3);
  await expect(page.locator('img, [onerror]')).toHaveCount(0);
  expect(alerts).toBe(0);
});

for (const count of [limits.minimumLevels, limits.levels]) {
  test(`shows a profile with a scale of ${count} levels`, async ({ page }) => {
    const top = count - 1;
    await openProfile(
      page,
      createScale(count, [
        {
          current: null,
          desired: top,
          outcomes: [
            ['Highest', top],
            ['Lowest', 0],
          ],
        },
        { current: null, desired: 0, outcomes: [['Too high', top]] },
        { current: null, desired: null, outcomes: [['Unknown', 0]] },
        { current: null, desired: top },
      ]),
    );
    // From low to high, also when the document has another order.
    await expectProfile(page, {
      'Skill 0':
        `Level: ${top} Level ${top} Lowest Level: 0 Level 0 ` +
        `Highest Level: ${top} Level ${top}`,
      'Skill 1': `Level: 0 Level 0 ${none}`,
      'Skill 2': 'Not rated yet',
      'Skill 3': `Level: ${top} Level ${top} ${noneAtAll}`,
    });
    const { radius, ringRadii, to } = await readChart(page);
    expect(ringRadii).toHaveLength(count);
    expectSide(to, radius, [top, 0, null, top], top, [{ axes: [3, 0, 1], isClosed: false }]);
  });
}

test('shows every skill of a full mapping', async ({ page }) => {
  const scale = createScale(
    6,
    Array.from({ length: limits.skills }, (_, index) => ({
      current: null,
      desired: index % 7 === 6 ? null : index % 7,
      outcomes: [[`Outcome ${index}`, 3]],
    })),
  );
  await openProfile(page, scale);
  // An expectation that starts too early makes Playwright describe the whole page.
  await button(page, 'Skill 199').waitFor();
  await expect(main(page).getByRole('heading', { level: 4 })).toHaveCount(limits.skills);
  await expect(summary(page)).toContainText('28 skills are not rated yet.');
  await expect(main(page)).toContainText('With this many skills, the radar chart is hard to read.');
  await fold(page, 'Skill 199').click();
  await expect(item(page, 'Skill 199')).toHaveText(
    'Skill 199 Level: 3 Level 3 Outcome 199 Level: 3 Level 3',
    { useInnerText: true },
  );
  await fold(page, 'Skill 199').click();
  await expect(item(page, 'Skill 199')).not.toContainText('Outcome');
  expect(await measureOverflow(page)).toBe(0);
});

for (const { locale, section, gaps, desired, unrated, fold: foldLabel, close } of [
  {
    locale: 'nl-NL',
    section: 'Skillsprofiel',
    gaps: 'Gapanalyse',
    desired: 'Profiel van Planner, gewenst',
    unrated: 'Nog niet ingeschat',
    fold: 'Leeruitkomsten: ',
    close: 'Sluiten',
  },
  {
    locale: 'en-GB',
    section: 'Skills profile',
    gaps: 'Gap analysis',
    desired: 'Profile of Planner, desired',
    unrated: 'Not rated yet',
    fold: 'Learning outcomes: ',
    close: 'Close',
  },
]) {
  for (const width of [1440, 1024, 390, 360]) {
    test.describe(`the skills profile in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      const expectGood = async (page: Page) => {
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
      };

      test('is accessible and fits, folded and unfolded', async ({ page }) => {
        await openFile(page, workshopWithRows);
        await goTo(page, section);
        await expect(summary(page)).toContainText(desired);
        await expectGood(page);
        await unfoldAll(main(page));
        await expectGood(page);
        await main(page).getByRole('combobox').nth(1).selectOption({ index: 0 });
        await expect(item(page, 'Reporting')).toContainText(unrated);
        await button(page, `${foldLabel}Planning`).click();
        await expectGood(page);
        await button(page, 'Planning').click();
        await expectGood(page);
        await button(page, close).click();
        await expect(button(page, 'Planning')).toBeFocused();
        await goTo(page, gaps);
        await button(page, `${foldLabel}Purchasing`).click();
        await expectGood(page);
        await unfoldAll(main(page));
        await expectGood(page);
      });

      test('fits with long names', async ({ page }) => {
        await openFile(page, {
          ...workshopWithRows,
          levels: workshop.levels.map((level) => ({ ...level, name: long })),
          roles: workshop.roles.map((role) => ({ ...role, name: long })),
          skills: workshopWithRows.skills.map((skill) => ({
            ...skill,
            name: skill.id === workshopIds.planning ? skill.name : long,
            outcomes: skill.outcomes.map((outcome) => ({
              ...outcome,
              title: long,
              levelId: outcome.levelId && workshopLevelId(1),
            })),
          })),
        });
        await goTo(page, section);
        await expectGood(page);
        await button(page, `${foldLabel}Planning`).click();
        await expectGood(page);
        await unfoldAll(main(page));
        await expectGood(page);
      });
    });
  }
}
