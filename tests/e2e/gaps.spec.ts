import { expect, test as base, type Page } from '@playwright/test';
import { createScale } from '../../src/core/fixtures/scale';
import { testId } from '../../src/core/fixtures/bakery';
import { workshop, workshopIds } from '../../src/core/fixtures/workshop';
import { limits } from '../../src/core/limits';
import type { Role, SkillsMap } from '../../src/core/schema';
import {
  downloadRoute,
  editLevels,
  expectAccessible,
  expectSameContent,
  measureOverflow,
  openFile,
  pressTab,
  readAutosave,
  saveFile,
  startMapping,
  tabTo,
  unfoldAll,
} from './helpers';
import { workshopWithRows } from './printing';

/** Every test here also fails on an error that only shows in the console. */
const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', ({ message }) => errors.push(message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const markup = '<img src=x onerror=alert(1)>';

type End = 'From' | 'To';

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Gap for each skill', exact: true });
const choice = (page: Page, end: End, name: 'Role' | 'Rating') =>
  page.getByRole('group', { name: end, exact: true }).getByRole('combobox', { name, exact: true });
/** What screen readers announce when the choices change. */
const totals = (page: Page) => main(page).getByRole('status').filter({ hasText: /\S/ });
const order = (page: Page, name: string) =>
  page
    .getByRole('group', { name: 'Order', exact: true })
    .getByRole('button', { name, exact: true });
const panel = (page: Page) => page.getByRole('complementary');
const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');
const redo = (page: Page) => page.keyboard.press('ControlOrMeta+Shift+z');

async function goTo(page: Page, section: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: section, exact: true }).click();
  await page.getByRole('heading', { level: 2, name: section, exact: true }).waitFor();
}

/** Opens a mapping at the gap analysis, in English. */
async function openGaps(page: Page, map: SkillsMap): Promise<void> {
  await openFile(page, map);
  await goTo(page, 'Gap analysis');
}

async function expectSides(page: Page, ...sides: [string, string, string, string]): Promise<void> {
  const fields = [
    choice(page, 'From', 'Role'),
    choice(page, 'From', 'Rating'),
    choice(page, 'To', 'Role'),
    choice(page, 'To', 'Rating'),
  ];
  for (const [index, field] of fields.entries()) {
    await expect(field.getByRole('option', { selected: true })).toHaveText(sides[index] ?? '');
  }
}

/** Skill, from, to, gap and status. */
type Row = [string, string, string, string, string];

/** What the cell with the gap says when it is unknown: a dash, and words for screen readers. */
const unknown = '– not known';

async function expectRows(page: Page, rows: Row[]): Promise<void> {
  await expect(table(page).getByRole('rowheader')).toHaveText(rows.map(([skill]) => skill));
  await expect(table(page).getByRole('cell')).toHaveText(
    rows.flatMap(([, from, to, gap, status]) => [gap, from, to, status]),
  );
}

/**
 * Unfolds every skill and checks the whole text below the heading for each skill with a gap, so that nothing too much is
 * there either.
 */
async function expectMissing(page: Page, skills: Record<string, string>): Promise<void> {
  const names = Object.keys(skills);
  await expect(main(page).getByRole('heading', { level: 4 })).toHaveText(names);
  await unfoldAll(main(page));
  for (const [name, text] of Object.entries(skills)) {
    const heading = page.getByRole('heading', { level: 4, name, exact: true });
    const item = main(page).getByRole('listitem').filter({ has: heading });
    await expect(item).toHaveText(`${name} ${text}`, { useInnerText: true });
  }
}

/** The tables in docs/plannen/mijlpaal-5.md, with the English names of the fixture. */
const plannerToDesired: Row[] = [
  ['Handling complaints', '2 Assisted', '4 Leading', '2', 'Not met yet'],
  ['Planning', '3 Independent', '3 Independent', '0', 'Met'],
  ['Consulting', '4 Leading', '2 Assisted', '0', 'Higher than needed'],
  ['Reporting', 'Not rated yet', '3 Independent', unknown, 'Not rated'],
  ['Purchasing', '0 Unfamiliar', '1 Aware', '1', 'Not met yet'],
  ['Managing stock', '0 Unfamiliar', '0 Unfamiliar', '0', 'Met'],
];
const plannerToSupervisor: Row[] = [
  ['Handling complaints', '2 Assisted', '5 Expert', '3', 'Not met yet'],
  ['Planning', '3 Independent', '4 Leading', '1', 'Not met yet'],
  ['Consulting', '4 Leading', '4 Leading', '0', 'Met'],
  ['Reporting', 'Not rated yet', 'Not rated yet', unknown, 'Not rated'],
  ['Purchasing', '0 Unfamiliar', '0 Unfamiliar', '0', 'Met'],
  ['Managing stock', '0 Unfamiliar', '2 Assisted', '2', 'Not met yet'],
];
const chooseLevels = 'Choose levels under Mapping';
const oneUnrated = `1 skill is not rated yet and does not count. ${chooseLevels}.`;
const withoutLevel =
  'Without a level Without a level, it is not known whether these learning outcomes are needed.';

function pick(rows: Row[], ...skills: string[]): Row[] {
  return skills.map((name) => {
    const row = rows.find(([skill]) => skill === name);
    if (!row) throw new Error(`The table does not have ${name}`);
    return row;
  });
}

function changeRole(map: SkillsMap, id: string, change: Partial<Role>): SkillsMap {
  return {
    ...map,
    roles: map.roles.map((role) => (role.id === id ? { ...role, ...change } : role)),
  };
}

test('compares the first role now and later, as in the worked example', async ({ page }) => {
  await openGaps(page, workshop);
  await expectSides(page, 'Planner', 'Current', 'Planner', 'Desired');
  await expectRows(page, plannerToDesired);
  await expect(table(page).getByRole('columnheader')).toHaveText([
    'Skill',
    'Gap',
    'From, current: Planner',
    'To, desired: Planner',
    'Status',
  ]);
  await expect(totals(page)).toHaveText(
    `Total gap: 3 levels From: Planner, current. To: Planner, desired. ${oneUnrated}`,
    { useInnerText: true },
  );
  await expectMissing(page, {
    'Handling complaints':
      'Gap 2: 2 Assisted → 4 Leading ' +
      'Solves complaints Level: 3 Independent Prevents complaints Level: 4 Leading ' +
      `${withoutLevel} Knows the house rules`,
    Purchasing: 'Gap 1: 0 Unfamiliar → 1 Aware Places an order Level: 1 Aware',
  });
});

test('compares a current role with a new role, as in the worked example', async ({ page }) => {
  await openGaps(page, workshop);
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await expectSides(page, 'Planner', 'Current', 'Supervisor', 'Desired');
  await expectRows(page, plannerToSupervisor);
  await expect(totals(page)).toHaveText(
    `Total gap: 6 levels From: Planner, current. To: Supervisor, desired. ${oneUnrated}`,
    { useInnerText: true },
  );
  await expectMissing(page, {
    'Handling complaints':
      'Gap 3: 2 Assisted → 5 Expert ' +
      'Solves complaints Level: 3 Independent Prevents complaints Level: 4 Leading ' +
      `Improves the procedure Level: 5 Expert ${withoutLevel} Knows the house rules`,
    Planning: 'Gap 1: 3 Independent → 4 Leading Plans for a team Level: 4 Leading',
    'Managing stock':
      'Gap 2: 0 Unfamiliar → 2 Assisted No learning outcomes with a level are missing for this gap.',
  });
});

test('starts with desired for a role without current ratings', async ({ page }) => {
  await openGaps(page, workshop);
  await choice(page, 'From', 'Role').selectOption({ label: 'Supervisor' });
  await expectSides(page, 'Supervisor', 'Desired', 'Planner', 'Desired');
  await expectRows(page, [
    ['Handling complaints', '5 Expert', '4 Leading', '0', 'Higher than needed'],
    ['Planning', '4 Leading', '3 Independent', '0', 'Higher than needed'],
    ['Consulting', '4 Leading', '2 Assisted', '0', 'Higher than needed'],
    ['Reporting', 'Not rated yet', '3 Independent', unknown, 'Not rated'],
    ['Purchasing', '0 Unfamiliar', '1 Aware', '1', 'Not met yet'],
    ['Managing stock', '2 Assisted', '0 Unfamiliar', '0', 'Higher than needed'],
  ]);
  await expect(totals(page)).toContainText('Total gap: 1 level');
  await expect(totals(page)).not.toContainText('1 levels');

  // The kind can change, until another role brings back the standard.
  await choice(page, 'From', 'Rating').selectOption({ label: 'Current' });
  await expectSides(page, 'Supervisor', 'Current', 'Planner', 'Desired');
  await expect(totals(page)).toContainText(
    'Total gap: not known yet From: Supervisor, current. To: Planner, desired. ' +
      `No skill is rated on both sides. ${chooseLevels}.`,
    { useInnerText: true },
  );
  await expect(main(page)).toContainText('only shows once a skill is rated on both sides');
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await expectSides(page, 'Supervisor', 'Current', 'Supervisor', 'Desired');
  await choice(page, 'From', 'Role').selectOption({ label: 'Planner' });
  await expectSides(page, 'Planner', 'Current', 'Supervisor', 'Desired');
  await expectRows(page, plannerToSupervisor);
});

test('explains that equal sides have nothing to compare', async ({ page }) => {
  await openGaps(page, workshop);
  await choice(page, 'To', 'Rating').focus();
  await choice(page, 'To', 'Rating').selectOption({ label: 'Current' });
  await expect(totals(page)).toHaveText(
    'From and To are the same now, so there is nothing to compare. Choose another role or rating for one of them.',
  );
  await expect(table(page)).toHaveCount(0);
  await expect(main(page)).not.toContainText('Missing learning outcomes');
  await expect(choice(page, 'To', 'Rating')).toBeFocused();
  await expectAccessible(page);
  await choice(page, 'From', 'Rating').selectOption({ label: 'Desired' });
  await expectSides(page, 'Planner', 'Desired', 'Planner', 'Current');
  await expect(totals(page)).toContainText('Total gap: 2 levels');
  await expectRows(page, [
    ['Handling complaints', '4 Leading', '2 Assisted', '0', 'Higher than needed'],
    ['Planning', '3 Independent', '3 Independent', '0', 'Met'],
    ['Consulting', '2 Assisted', '4 Leading', '2', 'Not met yet'],
    ['Reporting', '3 Independent', 'Not rated yet', unknown, 'Not rated'],
    ['Purchasing', '1 Aware', '0 Unfamiliar', '0', 'Higher than needed'],
    ['Managing stock', '0 Unfamiliar', '0 Unfamiliar', '0', 'Met'],
  ]);
});

test('explains step by step what is needed first', async ({ page }) => {
  await startMapping(page, '#gaps');
  await expect(main(page)).toContainText('There are no skills to compare yet.');
  await expect(main(page)).toContainText('There are no roles to compare yet.');
  await expect(main(page)).not.toContainText('Nothing is rated yet.');
  await expect(main(page).getByRole('combobox')).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Add them under Skills' }).click();
  await page.getByRole('textbox', { name: 'New skill' }).fill('Baking');
  await page.keyboard.press('Enter');
  await goTo(page, 'Gap analysis');
  await expect(main(page)).not.toContainText('There are no skills');
  await page.getByRole('link', { name: 'Add them under Mapping' }).click();
  await page.getByRole('textbox', { name: 'New role' }).fill('Baker');
  await page.keyboard.press('Enter');
  await goTo(page, 'Gap analysis');
  await expect(main(page)).not.toContainText('There are no');
  await expect(main(page)).toContainText('Nothing is rated yet.');

  await page.getByRole('link', { name: 'Choose levels under Mapping' }).click();
  await page
    .getByRole('combobox', { name: 'Baking, Baker, desired', exact: true })
    .selectOption({ index: 1 });
  await goTo(page, 'Gap analysis');
  // One side is enough to show the table, but not for a total. That would look as if all is fine.
  await expect(table(page).getByRole('cell')).toHaveText([
    unknown,
    'Not rated yet',
    /^0 /,
    'Not rated',
  ]);
  await expect(totals(page)).toContainText('Total gap: not known yet');
  await expect(totals(page)).not.toContainText('0');
});

test('tells that nothing is missing when no skill has a gap', async ({ page }) => {
  await openGaps(page, createScale(3, [{ current: 1, desired: 1, outcomes: [['Bakes', 2]] }]));
  await expect(totals(page)).toContainText(
    'Total gap: 0 levels From: Role A, current. To: Role A, desired. All skills are rated.',
    {
      useInnerText: true,
    },
  );
  await expect(main(page)).toContainText('No rated skill has a gap');
  await expect(main(page)).not.toContainText('Bakes');
});

test('sorts by gap, with equal gaps in the order of the skills', async ({ page }) => {
  await openGaps(page, workshop);
  await expect(order(page, 'As in the skills list')).toHaveAttribute('aria-pressed', 'true');
  await order(page, 'Largest gap first').click();
  await expect(order(page, 'Largest gap first')).toHaveAttribute('aria-pressed', 'true');
  await expect(order(page, 'As in the skills list')).toHaveAttribute('aria-pressed', 'false');
  await expectRows(
    page,
    pick(
      plannerToDesired,
      ...['Handling complaints', 'Purchasing', 'Planning', 'Consulting', 'Managing stock'],
      'Reporting',
    ),
  );

  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await expectRows(
    page,
    pick(
      plannerToSupervisor,
      ...['Handling complaints', 'Managing stock', 'Planning', 'Consulting', 'Purchasing'],
      'Reporting',
    ),
  );
  // The learning outcomes have the order of the table.
  await expect(main(page).getByRole('heading', { level: 4 })).toHaveText([
    'Handling complaints',
    'Managing stock',
    'Planning',
  ]);
  await order(page, 'As in the skills list').click();
  await expectRows(page, plannerToSupervisor);
});

test('opens a skill to edit, and returns the focus after closing', async ({ page }) => {
  await openGaps(page, workshop);
  await order(page, 'Largest gap first').click();
  const skill = button(page, 'Purchasing');
  await skill.click();
  await expect(panel(page)).toHaveAccessibleName('Purchasing');
  await expect(panel(page).getByRole('textbox', { name: 'Name', exact: true })).toBeEditable();
  await expect(panel(page).getByRole('button', { name: 'Done', exact: true })).toBeVisible();
  await expect(skill).toHaveAttribute('aria-current', 'true');
  await panel(page).getByRole('button', { name: 'Close' }).click();
  await expect(panel(page)).toBeHidden();
  await expect(skill).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await skill.click();
  await expect(page.getByRole('main', { name: 'Purchasing', exact: true })).toBeVisible();
  await expect(table(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(table(page)).toBeVisible();
  await expect(skill).toBeFocused();
});

test('follows a change of a learning outcome, a name and a level at once', async ({ page }) => {
  await openGaps(page, workshop);
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  const planning = main(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 4, name: 'Planning' }) });
  await unfoldAll(planning);
  await button(page, 'Planning').click();
  await unfoldAll(panel(page));
  const level = panel(page).getByRole('combobox', { name: 'Level', exact: true });
  await level.selectOption({ label: '3 Independent' });
  // The role already has this level, so the learning outcome is not missing any more.
  await expect(planning).toContainText('No learning outcomes with a level are missing');
  await expect(planning).not.toContainText('Plans for a team');
  await level.selectOption({ label: 'No level' });
  await expect(planning).toHaveText(
    'Planning Gap 1: 3 Independent → 4 Leading ' +
      'No learning outcomes with a level are missing for this gap. ' +
      `${withoutLevel} Plans for a team`,
    { useInnerText: true },
  );
  await level.selectOption({ label: '4 Leading' });
  await panel(page).getByRole('textbox', { name: 'Title', exact: true }).fill('Plans ahead');
  await expect(planning).toContainText('Plans ahead');
  await expect(planning).toContainText('Level: 4 Leading');

  await goTo(page, 'Mapping');
  await page
    .getByRole('combobox', { name: 'Planning, Supervisor, desired', exact: true })
    .selectOption({ label: '5 Expert' });
  await page
    .getByRole('combobox', { name: 'Reporting, Planner, current', exact: true })
    .selectOption({ label: '0 Unfamiliar' });
  await goTo(page, 'Levels');
  await editLevels(page);
  await page
    .getByRole('group', { name: 'Level 5', exact: true })
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Master');
  await goTo(page, 'Gap analysis');
  await expect(
    table(page)
      .getByRole('row', { name: /^Planning/ })
      .getByRole('cell'),
  ).toHaveText(['2', '3 Independent', '5 Master', 'Not met yet']);
  await expect(
    table(page)
      .getByRole('row', { name: /^Reporting/ })
      .getByRole('cell'),
  ).toHaveText([unknown, '0 Unfamiliar', 'Not rated yet', 'Not rated']);
  await expect(totals(page)).toContainText('Total gap: 7 levels');

  // The name, both ratings, and then the title: the analysis follows every step.
  for (let step = 0; step < 3; step += 1) await undo(page);
  await expectRows(page, plannerToSupervisor);
  await unfoldAll(planning);
  await expect(planning).toContainText('Plans ahead');
  await undo(page);
  await expect(planning).toContainText('Plans for a team');
});

test('continues with the first role when a chosen role is removed', async ({ page }) => {
  await openGaps(page, workshop);
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await goTo(page, 'Mapping');
  await page.getByRole('button', { name: 'Roles (2)' }).click();
  await button(page, 'Remove: Supervisor').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await goTo(page, 'Gap analysis');
  await expectSides(page, 'Planner', 'Current', 'Planner', 'Desired');
  await expect(choice(page, 'To', 'Role').getByRole('option')).toHaveText(['Planner']);
  await expectRows(page, plannerToDesired);

  await undo(page);
  await expect(choice(page, 'To', 'Role').getByRole('option')).toHaveText([
    'Planner',
    'Supervisor',
  ]);
  // The choice does not come back, but the role does, with all its ratings.
  await expectSides(page, 'Planner', 'Current', 'Planner', 'Desired');
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await expectRows(page, plannerToSupervisor);

  // Undo and redo also work while the role is chosen, and the field keeps the focus.
  await choice(page, 'To', 'Role').focus();
  await redo(page);
  await expectSides(page, 'Planner', 'Current', 'Planner', 'Desired');
  await expect(choice(page, 'To', 'Role')).toBeFocused();
  await undo(page);
  expectSameContent(await saveFile(page), workshop);
});

test('follows undo and redo of a removed skill, and keeps the focus', async ({ page }) => {
  await openFile(page, workshop);
  await button(page, 'Remove: Purchasing').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
  await goTo(page, 'Gap analysis');
  await expectRows(
    page,
    plannerToDesired.filter(([skill]) => skill !== 'Purchasing'),
  );
  await expect(totals(page)).toContainText('Total gap: 2 levels');
  await undo(page);
  await expectRows(page, plannerToDesired);
  await expect(totals(page)).toContainText('Total gap: 3 levels');
  await button(page, 'Learning outcomes: Purchasing').click();
  await expect(main(page)).toContainText('Places an order');

  // The row with the focus disappears. Something in the sheet has to have the focus then.
  await button(page, 'Purchasing').focus();
  await redo(page);
  await expect(button(page, 'Purchasing')).toHaveCount(0);
  await expect(page.locator('body')).not.toBeFocused();
  // The panel closes with its skill.
  await undo(page);
  await button(page, 'Purchasing').click();
  await redo(page);
  await expect(panel(page)).toBeHidden();
  await expect(page.locator('body')).not.toBeFocused();
});

test('moves the focus to the table when undo takes away a gap', async ({ page }) => {
  await openFile(page, workshop);
  await goTo(page, 'Mapping');
  await page
    .getByRole('combobox', { name: 'Planning, Planner, desired', exact: true })
    .selectOption({ label: '5 Expert' });
  await goTo(page, 'Gap analysis');
  const toggle = button(page, 'Learning outcomes: Planning');
  await toggle.focus();
  await undo(page);
  await expect(toggle).toHaveCount(0);
  await expect(button(page, 'Planning')).toBeFocused();
});

for (const target of ['the choice of a role', 'the skill'] as const) {
  test(`keeps the focus in the sheet when undo takes away ${target}`, async ({ page }) => {
    const roles = workshop.roles.map((role) => ({
      ...role,
      ratings: { current: {}, desired: {} },
    }));
    await openFile(page, { ...workshop, roles });
    await goTo(page, 'Mapping');
    await page
      .getByRole('combobox', { name: 'Planning, Planner, desired', exact: true })
      .selectOption({ label: '3 Independent' });
    await goTo(page, 'Gap analysis');
    const field = target === 'the skill' ? button(page, 'Planning') : choice(page, 'From', 'Role');
    await field.focus();
    await undo(page);
    await expect(main(page)).toContainText('Nothing is rated yet.');
    // Otherwise the keyboard starts at the top of the page again.
    await expect(main(page)).toBeFocused();
  });
}

test('keeps the choices out of the document, until another document opens', async ({ page }) => {
  await openGaps(page, workshop);
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await choice(page, 'From', 'Rating').selectOption({ label: 'Desired' });
  await order(page, 'Largest gap first').click();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), workshop);
  // The browser keeps the work a moment after opening it.
  const readKept = async () => String(JSON.stringify(await readAutosave(page)));
  await expect.poll(readKept).toContain('Workshop');
  expect(await readKept()).not.toMatch(/gapChoices|"order|hidden/i);
  await expect(page).toHaveURL(/\/#gaps$/);

  for (const section of ['Skills', 'Mapping', 'Levels']) {
    await goTo(page, section);
    await goTo(page, 'Gap analysis');
    await expectSides(page, 'Planner', 'Desired', 'Supervisor', 'Desired');
    await expect(order(page, 'Largest gap first')).toHaveAttribute('aria-pressed', 'true');
  }

  // Another document, where the same roles exist
  const other = { ...workshop, id: testId(500_001), title: 'Other workshop' };
  await button(page, 'Menu').click();
  await downloadRoute.open(page, JSON.stringify(other), () => button(page, 'Open').click());
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Other workshop');
  await goTo(page, 'Gap analysis');
  await expectSides(page, 'Planner', 'Current', 'Planner', 'Desired');
  await expect(order(page, 'As in the skills list')).toHaveAttribute('aria-pressed', 'true');
  await expectRows(page, plannerToDesired);
});

test('shows HTML in names, titles and rows as text', async ({ page }) => {
  let alerts = 0;
  page.on('dialog', (alert) => {
    alerts += 1;
    void alert.dismiss();
  });
  const map = changeRole(workshop, workshopIds.planner, { name: markup });
  await openGaps(page, {
    ...map,
    levels: map.levels.map((level) => ({ ...level, name: markup })),
    skills: map.skills.map((skill) =>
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
  await expect(choice(page, 'From', 'Role').getByRole('option').first()).toHaveText(markup);
  await expect(totals(page)).toContainText(`From: ${markup}, current.`);
  await expect(table(page).getByRole('columnheader').nth(2)).toHaveText(`From, current: ${markup}`);
  await expect(table(page).getByRole('rowheader').nth(4)).toHaveText(markup);
  await expect(table(page).getByRole('cell').nth(1)).toHaveText(`2 ${markup}`);
  const item = main(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 4, name: markup }) });
  // The skill, both levels, the title, its level, the verb and the sentence
  await unfoldAll(item);
  await expect(item).toContainText(markup);
  expect((await item.innerText()).split(markup)).toHaveLength(8);
  await expect(page.locator('img, [onerror]')).toHaveCount(0);
  expect(alerts).toBe(0);
});

test('works with only the keyboard', async ({ page }) => {
  await openGaps(page, workshop);
  await tabTo(page, choice(page, 'From', 'Role'));
  for (const field of [
    choice(page, 'From', 'Rating'),
    choice(page, 'To', 'Role'),
    choice(page, 'To', 'Rating'),
    page.getByRole('link', { name: chooseLevels, exact: true }),
    button(page, 'Print'),
    order(page, 'As in the skills list'),
    order(page, 'Largest gap first'),
    ...workshop.skills.map(({ name }) => button(page, name)),
    button(page, 'Learning outcomes: Handling complaints'),
    button(page, 'Learning outcomes: Purchasing'),
    // The chart comes last, also where it stands next to the table.
    button(page, 'Download PNG'),
    button(page, 'Download SVG'),
    button(page, 'Skills in the radar chart'),
  ]) {
    await pressTab(page);
    await expect(field).toBeFocused();
  }
  await tabTo(page, choice(page, 'To', 'Role'), 'Shift+Tab');
  // The list jumps to what someone types.
  await page.keyboard.type('Sup');
  await expectSides(page, 'Planner', 'Current', 'Supervisor', 'Desired');
  await expect(choice(page, 'To', 'Role')).toBeFocused();
  await tabTo(page, order(page, 'Largest gap first'));
  await page.keyboard.press('Space');
  await expect(order(page, 'Largest gap first')).toBeFocused();
  await pressTab(page);
  await pressTab(page);
  await expect(button(page, 'Managing stock')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel(page)).toHaveAccessibleName('Managing stock');
  await expect(
    panel(page).getByRole('textbox', { name: 'Description', exact: true }),
  ).toBeEditable();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Managing stock')).toBeFocused();
  await pressTab(page);
  await expect(button(page, 'Planning')).toBeFocused();
});

test('tells roles with the same name apart', async ({ page }) => {
  await openGaps(page, changeRole(workshop, workshopIds.supervisor, { name: 'Planner' }));
  await expect(choice(page, 'To', 'Role').getByRole('option')).toHaveText([
    'Planner (1)',
    'Planner (2)',
  ]);
  await choice(page, 'To', 'Role').selectOption({ label: 'Planner (2)' });
  await expect(totals(page)).toContainText('From: Planner (1), current.');
  await expect(totals(page)).toContainText('To: Planner (2), desired.');
  await expectRows(page, plannerToSupervisor);
});

test('tells roles apart when a name already ends with a number', async ({ page }) => {
  const [planner] = workshop.roles;
  if (!planner) throw new Error('The example has a role');
  const roles = ['Planner', 'Planner', 'Planner (1)'].map((name, index) => ({
    ...planner,
    id: testId(3000 + index),
    name,
  }));
  await openGaps(page, { ...workshop, roles });
  const names = await choice(page, 'To', 'Role').getByRole('option').allTextContents();
  expect(new Set(names).size).toBe(roles.length);
});

for (const count of [limits.minimumLevels, limits.levels]) {
  test(`calculates with a scale of ${count} levels`, async ({ page }) => {
    const top = count - 1;
    await openGaps(
      page,
      createScale(count, [
        { current: 0, desired: top, outcomes: [['Highest', top]] },
        { current: top, desired: 0, outcomes: [['Surplus', top]] },
        { current: null, desired: 0 },
      ]),
    );
    await expectRows(page, [
      ['Skill 0', '0 Level 0', `${top} Level ${top}`, String(top), 'Not met yet'],
      ['Skill 1', `${top} Level ${top}`, '0 Level 0', '0', 'Higher than needed'],
      ['Skill 2', 'Not rated yet', '0 Level 0', unknown, 'Not rated'],
    ]);
    await expect(totals(page)).toContainText(`Total gap: ${top} level`);
    await expectMissing(page, {
      'Skill 0': `Gap ${top}: 0 Level 0 → ${top} Level ${top} Highest Level: ${top} Level ${top}`,
    });
  });
}

test('shows every skill of a full mapping, for the last of 100 roles', async ({ page }) => {
  const scale = createScale(
    6,
    Array.from({ length: limits.skills }, (_, index) => ({
      current: index % 7 === 6 ? null : index % 7,
      desired: 5,
    })),
  );
  const [first] = scale.roles;
  if (!first) throw new Error('The scale has a role');
  const roles = Array.from({ length: limits.roles }, (_, index) => ({
    ...first,
    id: testId(2000 + index),
    name: `Role ${index}`,
  }));
  await openGaps(page, { ...scale, roles });
  // An expectation that starts too early makes Playwright describe the whole page.
  await button(page, 'Skill 199').waitFor();
  await choice(page, 'To', 'Role').selectOption({ label: 'Role 99' });
  await expect(totals(page)).toContainText('To: Role 99, desired.');
  // 200 skills are 28 times 5+4+3+2+1+0 and one without a rating, and then ranks 0 to 3.
  await expect(totals(page)).toContainText('Total gap: 434 levels');
  await expect(totals(page)).toContainText('28 skills are not rated yet and do not count.');
  await order(page, 'Largest gap first').click();
  await expect(table(page).getByRole('rowheader').first()).toHaveText('Skill 0');
  await expect(table(page).getByRole('rowheader').nth(1)).toHaveText('Skill 7');
  await expect(table(page).getByRole('rowheader').last()).toHaveText('Skill 195');
  await expect(table(page).getByRole('rowheader')).toHaveCount(limits.skills);
  expect(await measureOverflow(page)).toBe(0);
});

for (const { locale, section, close } of [
  { locale: 'nl-NL', section: 'Gapanalyse', close: 'Sluiten' },
  { locale: 'en-GB', section: 'Gap analysis', close: 'Close' },
]) {
  for (const width of [1440, 1024, 390, 360]) {
    test.describe(`the gap analysis in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      test('is accessible and fits', async ({ page }) => {
        const expectGood = async () => {
          await expectAccessible(page);
          expect(await measureOverflow(page)).toBe(0);
        };
        const long = 'Onderhoudswerkzaamhedencoördinatie'.repeat(6).slice(0, limits.nameLength);
        const map = changeRole(workshopWithRows, workshopIds.planner, { name: long });
        await openFile(page, {
          ...map,
          levels: map.levels.map((level) => ({ ...level, name: long })),
          skills: map.skills.map((skill) => ({
            ...skill,
            name: skill.id === workshopIds.purchasing ? long : skill.name,
            outcomes: skill.outcomes.map((outcome) => ({ ...outcome, title: long })),
          })),
        });
        await goTo(page, section);
        await expectGood();
        await unfoldAll(main(page));
        await expectGood();
        await button(page, 'Planning').click();
        await expectGood();
        await button(page, close).click();
        await expect(button(page, 'Planning')).toBeFocused();

        // Without anything to compare
        await button(page, 'Menu').click();
        await page.getByRole('button', { name: /^(Nieuw|New)$/ }).click();
        await expect(main(page).getByRole('combobox')).toHaveCount(0);
        await goTo(page, section);
        await expectGood();
      });
    });
  }
}
