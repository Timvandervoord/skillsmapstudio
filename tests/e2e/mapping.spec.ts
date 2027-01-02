import { expect, type Locator, type Page, test } from '@playwright/test';
import { bakery, ids, testId } from '../../src/core/fixtures/bakery';
import { createScale, levelId, roleB, skillId } from '../../src/core/fixtures/scale';
import { limits } from '../../src/core/limits';
import type { Role, SkillsMap } from '../../src/core/schema';
import { measureSkillsMap, parseSkillsMap } from '../../src/core/skills-map-file';
import { createLargeMap } from '../../src/state/fixtures/large-map';
import {
  expectAccessible,
  editLevels,
  expectSameContent,
  getBrowserName,
  isChromium,
  measureOverflow,
  openFile,
  pickerRoute,
  pressTab,
  readAutosave,
  saveFile,
  startMapping,
  tabTo,
  isWebKitOnLinux,
} from './helpers';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const markup = '<img src=x onerror=alert(1)>';

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('table');
const cell = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
const chosen = (page: Page, name: string) =>
  cell(page, name).getByRole('option', { selected: true });
const rolesToggle = (page: Page) => page.getByRole('button', { name: /^(Rollen|Roles) \(\d+\)$/ });
const newRole = (page: Page) => page.getByRole('textbox', { name: 'New role', exact: true });
const role = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const field = (page: Page, roleName: string, name: string) =>
  role(page, roleName).getByRole('textbox', { name, exact: true });
const dialog = (page: Page) => page.getByRole('dialog');
const answer = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true });
/** What screen readers announce. */
const announcement = (page: Page, text: string) =>
  main(page).getByRole('status').getByText(text, { exact: true });
const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');
const redo = (page: Page) => page.keyboard.press('ControlOrMeta+Shift+z');

async function goToMapping(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: 'Mapping' }).click();
}

async function openMapping(page: Page, map: SkillsMap): Promise<void> {
  await openFile(page, map);
  await goToMapping(page);
  // An expectation that starts while the page still shows another part makes Playwright describe the
  // whole page after that, and with thousands of cells this takes longer than it waits.
  await rolesToggle(page).waitFor();
  await expect(rolesToggle(page)).toHaveText(new RegExp(`\\(${map.roles.length}\\)$`));
}

async function readRoles(page: Page): Promise<Role[]> {
  const result = parseSkillsMap(await saveFile(page));
  if (!result.ok) throw new Error(result.error.code);
  return result.map.roles;
}

/** A mapping of this size with many ratings, on a scale of 6. */
function createMatrix(skillCount: number, roleCount: number): SkillsMap {
  const scale = createScale(
    6,
    Array.from({ length: skillCount }, (_, index) => ({
      current: index % 7 === 6 ? null : index % 7,
      desired: index % 5 === 4 ? null : (index % 5) + 1,
    })),
  );
  const [first] = scale.roles;
  if (!first) throw new Error('The scale has a role');
  const roles = Array.from({ length: roleCount }, (_, index) => ({
    ...first,
    id: testId(2000 + index),
    name: `Role ${index}`,
  }));
  return { ...scale, roles };
}

/** Checks that nothing lies on top of an element, at its middle and just inside its round corners. */
async function expectUncovered(target: Locator): Promise<void> {
  const covered = await target.evaluate(
    (element, isWebKit) => {
      // Right after scrolling, WebKit on a Mac has its scrollbars on top of the edges for a moment. There
      // it finds the matrix itself or the cell below a header, although the screen is right.
      const isScrollbar = (found: Element | null, x: number, y: number) => {
        const matrix = element.closest('.matrix');
        if (!isWebKit || !matrix?.contains(found)) return false;
        const edge = matrix.getBoundingClientRect();
        return x > edge.right - 16 || y > edge.bottom - 16;
      };
      const { left, right, top, bottom } = element.getBoundingClientRect();
      const points = [
        [(left + right) / 2, (top + bottom) / 2],
        [left + 9, top + 9],
        [right - 9, top + 9],
        [left + 9, bottom - 9],
        [right - 9, bottom - 9],
      ] as const;
      return points.filter(([x, y]) => {
        const found = document.elementFromPoint(x, y);
        return !element.contains(found) && !isScrollbar(found, x, y);
      });
    },
    getBrowserName(target.page()) === 'webkit',
  );
  expect(covered).toEqual([]);
}

/** Checks that an element is cut off. Only Chromium counts that as not in the viewport. */
async function expectOutOfSight(target: Locator): Promise<void> {
  if (isChromium(target.page())) await expect(target).not.toBeInViewport();
  const isVisible = await target.evaluate((element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
  });
  expect(isVisible).toBe(false);
}

test('explains what is needed as long as there are no skills or roles', async ({ page }) => {
  await startMapping(page, '#mapping');
  await expect(main(page)).toContainText('There are no skills to rate yet.');
  await expect(main(page)).toContainText('There are no roles yet.');
  await expect(rolesToggle(page)).toHaveAttribute('aria-expanded', 'true');
  await newRole(page).fill('Baker');
  await page.keyboard.press('Enter');
  await expect(main(page)).not.toContainText('There are no roles yet.');
  await expect(table(page)).toBeHidden();
  await expect(main(page)).not.toContainText('A dash means');

  await page.getByRole('link', { name: 'Add them under Skills' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Skills');
  await page.getByRole('textbox', { name: 'New skill' }).fill('Baking');
  await page.keyboard.press('Enter');
  await goToMapping(page);
  await expect(rolesToggle(page)).toHaveAttribute('aria-expanded', 'false');
  await expect(cell(page, 'Baking, Baker, current')).toBeVisible();
  await expect(main(page)).toContainText('A dash means: not rated yet.');
});

test('adds roles at the end, and stays in the field', async ({ page }) => {
  await openMapping(page, { ...bakery, roles: [] });
  for (const [index, name] of ['Baker', 'Driver'].entries()) {
    await newRole(page).fill(name);
    if (index === 0) await page.keyboard.press('Enter');
    else await button(page, 'Add').click();
    await expect(newRole(page)).toBeFocused();
    await expect(newRole(page)).toHaveValue('');
    await expect(
      announcement(page, `“${name}” was added. Number of roles: ${index + 1}.`),
    ).toBeAttached();
  }
  await expect(rolesToggle(page)).toHaveText('Roles (2)');
  await expect(rolesToggle(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(table(page).getByRole('columnheader')).toHaveText([
    'Skill',
    'Baker',
    'Driver',
    ...['Current', 'Desired', 'Current', 'Desired'],
  ]);

  await newRole(page).fill('\u200b');
  await page.keyboard.press('Enter');
  await expect(newRole(page)).toHaveAccessibleDescription('Enter a name. It is required.');
  expect((await readRoles(page)).map(({ name, ratings }) => ({ name, ratings }))).toEqual(
    ['Baker', 'Driver'].map((name) => ({ name, ratings: { current: {}, desired: {} } })),
  );
});

test('changes the name and description of a role, and nothing else', async ({ page }) => {
  await openMapping(page, bakery);
  await expect(field(page, 'Baker', 'Name')).toBeHidden();
  await rolesToggle(page).click();
  await field(page, 'Baker', 'Name').fill('Pastry chef');
  await expect(table(page).getByRole('columnheader', { name: 'Pastry chef' })).toBeVisible();
  await expect(cell(page, 'Baking, Pastry chef, desired')).toHaveValue(ids.all);
  await field(page, 'Pastry chef', 'Description').fill('Early shift');
  const [baker, seller] = bakery.roles;
  if (!baker || !seller) throw new Error('The example has two roles');
  expectSameContent(await saveFile(page), {
    ...bakery,
    roles: [{ ...baker, name: 'Pastry chef', description: 'Early shift' }, seller],
  });

  const name = field(page, 'Pastry chef', 'Name');
  await name.fill('');
  await expect(name).toHaveAccessibleDescription(/^Enter a name/);
  await pressTab(page);
  await expect(name).toHaveValue('Pastry chef');

  // Typing in one field is one step.
  for (let step = 0; step < 2; step += 1) await button(page, 'Undo').click();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), bakery);
});

test('removes a role, and asks first when something goes with it', async ({ page }) => {
  await openMapping(page, bakery);
  await rolesToggle(page).click();
  await newRole(page).fill('Driver');
  await page.keyboard.press('Enter');
  await field(page, 'Driver', 'Name').focus();
  // The undo of a step puts the focus in the previous role, because there is no next one.
  await undo(page);
  await expect(field(page, 'Seller', 'Name')).toBeFocused();
  await redo(page);

  await button(page, 'Remove: Driver').click();
  await expect(dialog(page)).toBeHidden();
  await expect(field(page, 'Seller', 'Name')).toBeFocused();
  await expect(announcement(page, '“Driver” was removed. Number of roles: 2.')).toBeAttached();

  await button(page, 'Remove: Baker').focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toContainText('“Baker” has 4 ratings.');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Remove: Baker')).toBeFocused();
  await page.keyboard.press('Enter');
  await answer(page, 'Remove').click();
  await expect(field(page, 'Seller', 'Name')).toBeFocused();
  await expect(cell(page, 'Baking, Baker, current')).toHaveCount(0);

  await button(page, 'Remove: Seller').click();
  await expect(dialog(page)).toContainText('“Seller” has 1 rating and a description.');
  await answer(page, 'Remove').click();
  await expect(newRole(page)).toBeFocused();
  await expect(table(page)).toBeHidden();
  expectSameContent(await saveFile(page), { ...bakery, roles: [] });

  await button(page, 'Undo').click();
  await button(page, 'Undo').click();
  await expect(chosen(page, 'Baking, Baker, current')).toHaveText('1 Some');
});

test('explains that a mapping with 100 roles is full', async ({ page }) => {
  await openMapping(page, createMatrix(1, limits.roles));
  await rolesToggle(page).click();
  await newRole(page).fill('Too much');
  await button(page, 'Add').click();
  const reason = 'A mapping can have at most 100 roles. Remove one first to add another.';
  await expect(newRole(page)).toHaveAccessibleDescription(reason);
  await expect(newRole(page)).toHaveValue('Too much');
  await expect(rolesToggle(page)).toHaveText('Roles (100)');
});

test('explains that removing a role has to wait for another action', async ({ page }) => {
  await pickerRoute.prepare(page);
  await page.goto('./#mapping');
  await pickerRoute.open(page, JSON.stringify(bakery), () => button(page, 'Open a file').click());
  await rolesToggle(page).click();
  // Saving waits for permission, until the user closes that question of the browser.
  await page.evaluate(() => {
    Object.assign(FileSystemFileHandle.prototype, {
      requestPermission: () =>
        new Promise((resolve) => addEventListener('answer', () => resolve('prompt'))),
    });
  });
  await button(page, 'Save').click();
  await button(page, 'Remove: Baker').click();
  const reason = role(page, 'Baker').getByText('Nothing was changed, because another action');
  await expect(reason).toBeVisible();
  await expect(dialog(page)).toBeHidden();
  await page.evaluate(() => dispatchEvent(new Event('answer')));
  await expect(reason).toBeHidden();
  await button(page, 'Remove: Baker').click();
  await expect(dialog(page)).toBeVisible();
});

test('shows the whole choice of a cell in a tooltip', async ({ page }) => {
  const long = 'Onderhoudswerkzaamheden';
  const levels = bakery.levels.map((item) =>
    item.id === ids.some ? { ...item, name: long } : item,
  );
  await openMapping(page, { ...bakery, levels });
  /** The browser shows the title of the closest element that has one. */
  const getTooltip = (name: string) =>
    cell(page, name).evaluate((element) => element.closest('[title]')?.getAttribute('title'));
  const name = 'Baking, Baker, current';
  expect(await getTooltip(name)).toBe(`1 ${long}`);
  expect(await getTooltip('Cleaning, Seller, desired')).toBe('not rated yet');
  await cell(page, name).selectOption({ label: '0 None' });
  expect(await getTooltip(name)).toBe('0 None');
  await cell(page, name).selectOption('');
  expect(await getTooltip(name)).toBe('not rated yet');
  await undo(page);

  // Screen readers already get the choice as the value, so for them the tooltips change nothing. Only
  // Chromium shows a test what it gives to them.
  if (!isChromium(page)) return;
  const browser = await page.context().newCDPSession(page);
  const listAccessible = async () => {
    const { nodes } = await browser.send('Accessibility.getFullAXTree');
    return nodes
      .filter(({ ignored }) => !ignored)
      .map((node) => [node.role?.value, node.name?.value, node.description?.value]);
  };
  const withTooltips = await listAccessible();
  expect(withTooltips.flat()).toContain(name);
  const removed = await table(page).evaluate((element) => {
    const titled = element.querySelectorAll('td [title]');
    for (const part of titled) part.removeAttribute('title');
    return titled.length;
  });
  expect(removed).toBe(12);
  expect(await listAccessible()).toEqual(withTooltips);
  await expect(cell(page, name)).toHaveAccessibleDescription('');
});

test('is a table with headers for the skills, the roles and both kinds', async ({ page }) => {
  await openMapping(page, bakery);
  await expect(table(page)).toHaveAccessibleName('Level for each skill and role');
  await expect(table(page).getByRole('rowheader')).toHaveText(['Baking', 'Selling', 'Cleaning']);
  const scopes = await table(page)
    .locator('th')
    .evaluateAll((headers) => headers.map((header) => header.getAttribute('scope')));
  const expected = ['col', 'colgroup', 'colgroup', 'col', 'col', 'col', 'col', 'row', 'row', 'row'];
  expect(scopes).toEqual(expected);
  await expect(table(page).getByRole('combobox')).toHaveCount(12);
  await expect(cell(page, 'Baking, Baker, current').getByRole('option')).toHaveText([
    '– not rated yet',
    '0 None',
    '1 Some',
    '2 All',
  ]);
});

test('chooses, changes and clears a level, where not rated is not level 0', async ({ page }) => {
  await openMapping(page, bakery);
  const name = 'Cleaning, Seller, desired';
  await expect(chosen(page, name)).toHaveText('– not rated yet');

  const getDesired = async () => (await readRoles(page))[1]?.ratings.desired;
  await cell(page, name).selectOption({ label: '2 All' });
  await cell(page, name).selectOption({ label: '0 None' });
  await expect(chosen(page, name)).toHaveText('0 None');
  expect(await getDesired()).toEqual({ [ids.cleaning]: ids.none });
  await cell(page, name).selectOption({ label: '– not rated yet' });
  expect(await getDesired()).toEqual({});

  // Every choice is one step.
  for (const text of ['0 None', '2 All', '– not rated yet']) {
    await button(page, 'Undo').click();
    await expect(chosen(page, name)).toHaveText(text);
  }
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), bakery);
  await cell(page, name).focus();
  await redo(page);
  await expect(chosen(page, name)).toHaveText('2 All');
  await expect(cell(page, name)).toBeFocused();

  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'false');
  await redo(page);
  await expect(chosen(page, name)).toHaveText('0 None');
  // The browser keeps the work a moment after the change.
  await expect
    .poll(async () => {
      const kept = String(JSON.stringify(await readAutosave(page))).replaceAll(/\\n|[\\"\s]/g, '');
      return kept.includes(`desired:{${ids.cleaning}:${ids.none}}`);
    })
    .toBe(true);
  await page.reload();
  await expect(chosen(page, name)).toHaveText('0 None');
  await expect(chosen(page, 'Cleaning, Seller, current')).toHaveText('– not rated yet');
});

for (const count of [limits.minimumLevels, 6, limits.levels]) {
  test(`shows every level of a scale of ${count} in its own readable tint`, async ({ page }) => {
    const ranks = Array.from({ length: count }, (_, rank) => rank);
    const scale = createScale(
      count,
      ranks.map((rank) => ({ current: rank, desired: null })),
    );
    await openMapping(page, scale);
    const looks = [];
    for (const rank of ranks) {
      const name = `Skill ${rank}, Role A`;
      await expect(chosen(page, `${name}, current`)).toHaveText(`${rank} Level ${rank}`);
      looks.push(await measureLook(cell(page, `${name}, current`)));
      expect(await measureLook(cell(page, `${name}, desired`))).toMatchObject({
        luminance: 1,
        border: 'dotted',
      });
    }
    for (const [rank, { luminance, contrast, border }] of looks.entries()) {
      expect(contrast).toBeGreaterThanOrEqual(4.5);
      expect(border).toBe('solid');
      // Darker than the one below it, and the lowest is not white: also visible in shades of grey
      expect(luminance).toBeLessThan((looks[rank - 1]?.luminance ?? 0.92) - 0.01);
    }
    expect(looks.at(0)?.luminance).toBeGreaterThan(0.75);

    const highest = count - 1;
    const last = `Skill ${highest}, Role B, desired`;
    await cell(page, last).selectOption({ label: `${highest} Level ${highest}` });
    const ratings = (await readRoles(page)).find(({ id }) => id === roleB)?.ratings;
    expect(ratings?.desired).toEqual({ [skillId(highest)]: levelId(highest) });
  });
}

test('follows every change of the levels in the matrix and in the file', async ({ page }) => {
  const scale = createScale(4, [
    { current: 0, desired: null },
    { current: 1, desired: 3 },
    { current: 2, desired: 1 },
    { current: 3, desired: 2 },
  ]);
  const goToLevels = async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Levels' }).click();
    await editLevels(page);
  };
  /** Checks the cells of role A, first the current ones, and that a higher number is darker. */
  const expectCells = async (...expected: string[]) => {
    await goToMapping(page);
    const names = ['current', 'desired'].flatMap((side) =>
      scale.skills.map((skill) => `${skill.name}, Role A, ${side}`),
    );
    const luminances = new Map<string, number>();
    for (const [index, name] of names.entries()) {
      const text = expected[index] ?? '';
      await expect(chosen(page, name)).toHaveText(text);
      const { luminance, border } = await measureLook(cell(page, name));
      expect(border).toBe(text.startsWith('–') ? 'dotted' : 'solid');
      // The same level has the same tint everywhere.
      expect(luminances.get(text) ?? luminance).toBe(luminance);
      luminances.set(text, luminance);
    }
    const sorted = [...luminances].sort(([one], [other]) => (one < other ? -1 : 1));
    const rated = sorted.filter(([text]) => !text.startsWith('–')).map(([, value]) => value);
    expect(luminances.get('– not rated yet')).toBe(1);
    expect(rated).toEqual([...new Set(rated)].sort((one, other) => other - one));
  };

  await openMapping(page, scale);
  await goToLevels();
  await page
    .getByRole('group', { name: 'Level 2', exact: true })
    .getByRole('textbox', { name: 'Name', exact: true })
    .fill('Skilled');
  await expectCells(
    ...['0 Level 0', '1 Level 1', '2 Skilled', '3 Level 3'],
    ...['– not rated yet', '3 Level 3', '1 Level 1', '2 Skilled'],
  );

  await goToLevels();
  await page.getByRole('textbox', { name: 'New level', exact: true }).fill('Starter');
  await page
    .getByRole('combobox', { name: 'Place', exact: true })
    .selectOption({ label: 'Between 1 Level 1 and 0 Level 0' });
  await button(page, 'Add').click();
  await expectCells(
    ...['0 Level 0', '2 Level 1', '3 Skilled', '4 Level 3'],
    ...['– not rated yet', '4 Level 3', '2 Level 1', '3 Skilled'],
  );

  await goToLevels();
  await button(page, 'Move down: Skilled').click();
  await answer(page, 'Move').click();
  await expectCells(
    ...['0 Level 0', '3 Level 1', '2 Skilled', '4 Level 3'],
    ...['– not rated yet', '4 Level 3', '3 Level 1', '2 Skilled'],
  );
  // Until here every rating keeps its level.
  expect(await readRoles(page)).toEqual(scale.roles);

  await goToLevels();
  await button(page, 'Remove: Level 1').click();
  await dialog(page)
    .getByRole('combobox', { name: 'Replacement level' })
    .selectOption({ label: '4 Level 3' });
  await answer(page, 'Remove').click();
  await expectCells(
    ...['0 Level 0', '3 Level 3', '2 Skilled', '3 Level 3'],
    ...['– not rated yet', '3 Level 3', '3 Level 3', '2 Skilled'],
  );
  expect((await readRoles(page))[0]?.ratings).toEqual({
    current: Object.fromEntries([0, 3, 2, 3].map((rank, i) => [skillId(i), levelId(rank)])),
    // Without a key for the first skill, because that is not rated.
    desired: Object.fromEntries([3, 3, 2].map((rank, i) => [skillId(i + 1), levelId(rank)])),
  });
});

/** Measures the colours that the browser calculated. */
function measureLook(target: Locator) {
  return target.evaluate((element) => {
    const context = document.createElement('canvas').getContext('2d');
    if (!context) throw new Error('No canvas');
    const getLuminance = (color: string): number => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [red = 0, green = 0, blue = 0] = [...context.getImageData(0, 0, 1, 1).data].map(
        (value) =>
          value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const { backgroundColor, color, borderTopStyle } = getComputedStyle(element);
    const luminance = getLuminance(backgroundColor);
    return {
      luminance,
      contrast: (luminance + 0.05) / (getLuminance(color) + 0.05),
      border: borderTopStyle,
    };
  });
}

test('shows both kinds, or only current or desired', async ({ page }) => {
  await openMapping(page, bakery);
  const view = (name: string) =>
    page.getByRole('group', { name: 'Show', exact: true }).getByRole('button', {
      name,
      exact: true,
    });
  await expect(view('Current and desired')).toHaveAttribute('aria-pressed', 'true');
  for (const [name, visible, hidden] of [
    ['Only current', 'current', 'desired'],
    ['Only desired', 'desired', 'current'],
  ] as const) {
    await view(name).click();
    await expect(view(name)).toHaveAttribute('aria-pressed', 'true');
    await expect(table(page).getByRole('combobox')).toHaveCount(6);
    await expect(cell(page, `Baking, Baker, ${visible}`)).toBeVisible();
    await expect(cell(page, `Baking, Baker, ${hidden}`)).toHaveCount(0);
  }
  await cell(page, 'Baking, Baker, desired').selectOption({ label: '0 None' });
  await view('Current and desired').click();
  await expect(chosen(page, 'Baking, Baker, desired')).toHaveText('0 None');
  await expect(chosen(page, 'Baking, Baker, current')).toHaveText('1 Some');
  // It stays while the user visits another part, and is not a part of the document.
  await view('Only desired').click();
  await page.getByRole('navigation').getByRole('link', { name: 'Levels' }).click();
  await goToMapping(page);
  await expect(view('Only desired')).toHaveAttribute('aria-pressed', 'true');
  await expect(table(page).getByRole('combobox')).toHaveCount(6);
  await button(page, 'Undo').click();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), bakery);
});

for (const { width, height } of [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
  { width: 1024, height: 390 },
]) {
  test.describe(`a large matrix, ${width} by ${height} px`, () => {
    test.use({ viewport: { width, height } });

    test('keeps the headers in view, and never covers what has the focus', async ({ page }) => {
      await openMapping(page, createMatrix(50, 30));
      const role15 = table(page).getByRole('columnheader', { name: 'Role 15', exact: true });
      const skill25 = button(page, 'Skill 25');
      const target = cell(page, 'Skill 25, Role 15, desired');
      await target.focus();
      await expectUncovered(target);
      await expectUncovered(skill25);
      await expectUncovered(role15.getByText('Role 15'));
      await expectUncovered(table(page).getByRole('columnheader', { name: 'Skill', exact: true }));
      const sides = table(page).getByRole('columnheader', { name: 'Desired', exact: true });
      await expectUncovered(sides.nth(15));

      // Along the row in both directions, and to the next row
      for (const [key, steps] of [
        ['Tab', 5],
        ['Shift+Tab', 12],
      ] as const) {
        for (let step = 0; step < steps; step += 1) {
          await pressTab(page, key);
          await expectUncovered(page.locator(':focus'));
          await expectUncovered(skill25);
        }
      }
      for (const name of ['Skill 49, Role 29, desired', 'Skill 0, Role 0, current']) {
        await cell(page, name).focus();
        await expectUncovered(cell(page, name));
      }
      await cell(page, 'Skill 24, Role 29, desired').focus();
      for (let step = 0; step < 4; step += 1) {
        await pressTab(page);
        await expectUncovered(page.locator(':focus'));
      }
      await cell(page, 'Skill 25, Role 0, current').focus();
      for (let step = 0; step < 4; step += 1) {
        await pressTab(page, 'Shift+Tab');
        await expectUncovered(page.locator(':focus'));
      }
      expect(await measureOverflow(page)).toBe(0);
    });
  });
}

test('opens the specification of a skill to edit, and returns to the skill', async ({ page }) => {
  await openMapping(page, createMatrix(30, 20));
  await cell(page, 'Skill 20, Role 15, current').focus();
  const getScroll = () => table(page).evaluate((element) => element.parentElement?.scrollLeft);
  const before = await getScroll();
  expect(before).toBeGreaterThan(0);

  await button(page, 'Skill 20').click();
  const panel = page.getByRole('complementary');
  await expect(panel).toHaveAccessibleName('Skill 20');
  await expect(panel.getByRole('textbox', { name: 'Name', exact: true })).toBeEditable();
  await expect(button(page, 'Skill 20')).toHaveAttribute('aria-current', 'true');
  // The matrix stays usable next to it, and follows the name.
  await panel.getByRole('textbox', { name: 'Name', exact: true }).fill('Baking');
  await cell(page, 'Baking, Role 15, current').selectOption({ label: '3 Level 3' });
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toBeHidden();
  await expect(button(page, 'Baking')).toBeFocused();
  // The matrix does not jump back to its first column.
  expect(await getScroll()).toBeGreaterThanOrEqual(before ?? 0);

  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Baking').click();
  await expect(cell(page, 'Baking, Role 15, current')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Baking')).toBeFocused();
  await expectUncovered(button(page, 'Baking'));
});

test('does not scroll back to the cell with the focus when the user returns to the window', async ({
  page,
}) => {
  await openMapping(page, createMatrix(50, 30));
  const target = cell(page, 'Skill 1, Role 1, current');
  await target.focus();
  const scroller = table(page).locator('..');
  const getScroll = () => scroller.evaluate((element) => element.scrollTop);
  await scroller.evaluate((element) => element.scrollTo(0, 800));
  // The window of a test always has the focus, so these are the events of leaving and returning.
  const returnToWindow = () =>
    target.evaluate((element) => {
      window.dispatchEvent(new FocusEvent('blur'));
      window.dispatchEvent(new FocusEvent('focus'));
      element.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
  for (let time = 0; time < 2; time += 1) {
    await returnToWindow();
    expect(await getScroll()).toBe(800);
  }
  // Moving the focus still scrolls.
  await pressTab(page);
  await expect(cell(page, 'Skill 1, Role 1, desired')).toBeFocused();
  await expectUncovered(page.locator(':focus'));
});

test('skips the matrix with one key press', async ({ page }) => {
  await openMapping(page, createMatrix(50, 30));
  const skip = button(page, 'Skip the matrix');
  const link = page.getByRole('navigation').getByRole('link', { name: 'Mapping' });
  await expectOutOfSight(skip);
  await rolesToggle(page).focus();
  await tabTo(page, button(page, 'Only desired'));
  await pressTab(page);
  await expect(skip).toBeFocused();
  await expectUncovered(skip);
  await page.keyboard.press('Enter');
  await expect(link).toBeFocused();
  await expect(page).toHaveURL(/#mapping$/);
  await expectOutOfSight(skip);
  await pressTab(page);
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Skills profile' }),
  ).toBeFocused();

  // Without skipping, the first skill is next.
  await skip.focus();
  await pressTab(page);
  // Firefox also stops at a part of the page that scrolls, so that the arrow keys work there.
  if (getBrowserName(page) === 'firefox') {
    await expect(table(page).locator('..')).toBeFocused();
    await pressTab(page);
  }
  await expect(button(page, 'Skill 0')).toBeFocused();
});

test('works with only the keyboard', async ({ page }) => {
  await openMapping(page, { ...bakery, roles: [] });
  await tabTo(page, newRole(page));
  await page.keyboard.type('Driver');
  await page.keyboard.press('Enter');
  await tabTo(page, field(page, 'Driver', 'Description'));
  await page.keyboard.type('Brings bread');
  await tabTo(page, rolesToggle(page), 'Shift+Tab');
  await page.keyboard.press('Space');
  await expect(newRole(page)).toBeHidden();

  await tabTo(page, cell(page, 'Baking, Driver, desired'));
  // The list to choose from jumps to what someone types.
  await page.keyboard.type('2');
  await expect(chosen(page, 'Baking, Driver, desired')).toHaveText('2 All');
  await pressTab(page);
  await expect(button(page, 'Selling')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Selling')).toBeFocused();
  await pressTab(page);
  await page.keyboard.type('0');
  await expect(chosen(page, 'Selling, Driver, current')).toHaveText('0 None');

  await tabTo(page, button(page, 'Only desired'), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(cell(page, 'Selling, Driver, current')).toHaveCount(0);
  const [driver] = await readRoles(page);
  expect(driver).toMatchObject({
    name: 'Driver',
    description: 'Brings bread',
    ratings: { current: { [ids.selling]: ids.none }, desired: { [ids.baking]: ids.all } },
  });
});

test('keeps the focus when undo and redo change the rows and columns', async ({ page }) => {
  await openMapping(page, { ...bakery, roles: bakery.roles.slice(0, 1) });
  await rolesToggle(page).click();
  await newRole(page).fill('Driver');
  await page.keyboard.press('Enter');
  await rolesToggle(page).click();

  // The column with the focus disappears, so the user goes on in the same row.
  await cell(page, 'Selling, Driver, desired').focus();
  await undo(page);
  await expect(cell(page, 'Selling, Driver, desired')).toHaveCount(0);
  await expect(cell(page, 'Selling, Baker, desired')).toBeFocused();
  await redo(page);
  await expect(cell(page, 'Selling, Driver, desired')).toBeVisible();
  await expect(cell(page, 'Selling, Baker, desired')).toBeFocused();
  await undo(page);

  // The only role disappears, with the list of roles open or folded away.
  for (const isOpen of [true, false]) {
    await rolesToggle(page).click();
    await button(page, 'Remove: Baker').click();
    await answer(page, 'Remove').click();
    await undo(page);
    if (!isOpen) await rolesToggle(page).click();
    await cell(page, 'Selling, Baker, current').focus();
    await redo(page);
    await expect(table(page)).toBeHidden();
    await expect(isOpen ? newRole(page) : rolesToggle(page)).toBeFocused();
    await undo(page);
    if (isOpen) await rolesToggle(page).click();
  }
});

test('keeps the focus when undo takes away or moves the skill of a cell', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Move up: Cleaning').click();
  await page.getByRole('textbox', { name: 'New skill' }).fill('Packing');
  await page.keyboard.press('Enter');
  await goToMapping(page);
  await cell(page, 'Packing, Seller, current').focus();
  await undo(page);
  await expect(button(page, 'Selling')).toBeFocused();
  await cell(page, 'Cleaning, Seller, current').focus();
  await undo(page);
  await expect(table(page).getByRole('rowheader')).toHaveText(['Baking', 'Selling', 'Cleaning']);
  await expect(cell(page, 'Cleaning, Seller, current')).toBeFocused();
});

test('shows the old level again when the mapping would become too large', async ({ page }) => {
  const [skill] = bakery.skills;
  const [baker] = bakery.roles;
  if (!skill || !baker) throw new Error('The example has a skill and a role');
  const large = createLargeMap(limits.fileBytes - 3000);
  const roles = [{ ...baker, ratings: { current: {}, desired: { [testId(1199)]: ids.some } } }];
  const map = { ...large, description: '', roles };
  const filled = { ...map, description: 'x'.repeat(limits.fileBytes - measureSkillsMap(map) - 9) };
  await openMapping(page, filled);

  const name = 'Skill 199, Baker, current';
  const reason = /^This would make the mapping larger than 5 MB/;
  await cell(page, name).focus();
  await cell(page, name).selectOption({ label: '2 All' });
  await expect(chosen(page, name)).toHaveText('– not rated yet');
  await expect(cell(page, name)).toHaveAccessibleDescription(reason);
  await expect(cell(page, 'Skill 199, Baker, desired')).toHaveAccessibleDescription('');
  await expect(cell(page, name)).toBeFocused();
  await expectUncovered(cell(page, name));
  await expectUncovered(page.getByText(reason).last());
  await expectAccessible(page);

  // Clearing makes the file smaller, so that is possible.
  await cell(page, 'Skill 199, Baker, desired').selectOption('');
  await expect(cell(page, name)).toHaveAccessibleDescription('');
  await expect(chosen(page, 'Skill 199, Baker, desired')).toHaveText('– not rated yet');
});

test('shows HTML in names and descriptions as text everywhere', async ({ page }) => {
  let alerts = 0;
  page.on('dialog', (alert) => {
    alerts += 1;
    void alert.dismiss();
  });
  const rename = <Item extends { id: string }>(items: Item[], id: string) =>
    items.map((item) => (item.id === id ? { ...item, name: markup, description: markup } : item));
  await openFile(page, {
    ...bakery,
    levels: bakery.levels.map((item) => (item.id === ids.some ? { ...item, name: markup } : item)),
    skills: rename(bakery.skills, ids.baking),
    roles: rename(bakery.roles, ids.baker),
  });
  await goToMapping(page);
  await rolesToggle(page).click();
  await expect(chosen(page, `${markup}, ${markup}, current`)).toHaveText(`1 ${markup}`);
  await expect(field(page, markup, 'Description')).toHaveValue(markup);
  await expect(table(page).getByRole('rowheader').first()).toHaveText(markup);
  await expect(table(page).getByRole('columnheader').nth(1)).toHaveText(markup);
  await button(page, `Remove: ${markup}`).click();
  await expect(dialog(page)).toContainText(`“${markup}” has 4 ratings and a description.`);
  await answer(page, 'Remove').click();
  await expect(announcement(page, `“${markup}” was removed. Number of roles: 1.`)).toBeAttached();
  await expect(page.locator('img, [onerror]')).toHaveCount(0);
  expect(alerts).toBe(0);
});

test('shows a change within 100 ms with 50 skills and 30 roles', async ({ page }) => {
  await openMapping(page, createMatrix(50, 30));
  await expect(table(page).getByRole('combobox')).toHaveCount(3000);
  /** From the choice until after the browser painted it, for a number of cells across the matrix. */
  const measure = () =>
    table(page).evaluate(async (element) => {
      const cellIds = [...element.querySelectorAll('select')].map(({ id }) => id);
      // Looked up every time, because a cell that is no longer in the page would always seem fast
      const findCell = (index: number): HTMLSelectElement => {
        const found = document.getElementById(cellIds[(index * 97) % cellIds.length] ?? '');
        if (!(found instanceof HTMLSelectElement)) throw new Error('No cell');
        return found;
      };
      const waitForPaint = () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const times: number[] = [];
      for (let index = 0; index < 21; index += 1) {
        const select = findCell(index);
        select.focus();
        await waitForPaint();
        const next = select.selectedIndex === 3 ? 4 : 3;
        select.selectedIndex = next;
        const start = performance.now();
        select.dispatchEvent(new Event('change', { bubbles: true }));
        await waitForPaint();
        times.push(performance.now() - start);
        // The app also gives the cell its tint, so this is not only what the test chose itself.
        const shown = findCell(index);
        const share = shown.style.getPropertyValue('--rank-share');
        if (shown.selectedIndex !== next || share !== `${(next - 1) * 20}%`) {
          throw new Error('The cell does not show the choice');
        }
      }
      return times.sort((one, other) => one - other);
    });
  // WebKit on Linux needs 100 ms to paint another choice in a list, also when the app does nothing.
  const limit = isWebKitOnLinux(page) ? Infinity : 100;
  // The middle one, because a computer that is busy with other tests sometimes takes a break.
  expect((await measure())[10]).toBeLessThan(limit);
  await button(page, 'Skill 0').click();
  await expect(page.getByRole('complementary', { name: 'Skill 0' })).toBeVisible();
  expect((await measure())[10]).toBeLessThan(limit);
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'false');
});

for (const { locale, add, skip } of [
  { locale: 'nl-NL', add: 'Toevoegen', skip: 'Matrix overslaan' },
  { locale: 'en-GB', add: 'Add', skip: 'Skip the matrix' },
]) {
  for (const width of [1440, 1024, 390, 360]) {
    test.describe(`the mapping in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      test('is accessible and fits', async ({ page }) => {
        const long = 'Onderhoudswerkzaamhedencoördinatie'.repeat(5);
        const map = {
          ...bakery,
          levels: bakery.levels.map((item) =>
            item.id === ids.some ? { ...item, name: long } : item,
          ),
          skills: bakery.skills.map((item) =>
            item.id === ids.selling ? { ...item, name: long } : item,
          ),
          roles: bakery.roles.map((item) =>
            item.id === ids.baker ? { ...item, name: long, description: long } : item,
          ),
        };
        const expectGood = async () => {
          await expectAccessible(page);
          expect(await measureOverflow(page)).toBe(0);
        };
        await openMapping(page, map);
        await expectGood();
        // The skills leave room for at least one whole cell.
        const first = table(page).getByRole('combobox').first();
        await first.scrollIntoViewIfNeeded();
        await expectUncovered(first);

        await button(page, skip).focus();
        await expectUncovered(button(page, skip));
        await expectGood();

        await rolesToggle(page).click();
        await button(page, add).click();
        await expect(page.locator('[aria-invalid="true"]')).toBeFocused();
        await expectGood();

        await openMappingEmpty(page);
        await expectGood();
      });
    });
  }
}

/** Goes to the mapping of a new document, without skills and roles. */
async function openMappingEmpty(page: Page): Promise<void> {
  await button(page, 'Menu').click();
  await page.getByRole('button', { name: /^(Nieuw|New)$/ }).click();
  await expect(rolesToggle(page)).toHaveText(/\(0\)$/);
}
