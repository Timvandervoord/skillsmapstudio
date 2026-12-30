import { expect, type Locator, type Page, test as base } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { testId } from '../../src/core/fixtures/bakery';
import { workshop } from '../../src/core/fixtures/workshop';
import { limits } from '../../src/core/limits';
import type { SkillsMap } from '../../src/core/schema';
import {
  clickWithFocus,
  expectAccessible,
  expectSameContent,
  measureOverflow,
  openFile,
  pressTab,
  saveFile,
  startMapping,
  tabTo,
} from './helpers';
import { readPrintCalls, watchPrinting } from './printing';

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
test.beforeEach(({ page }) => watchPrinting(page));

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** A row of the menu. Its name goes on with the choices of the user, and with why it is not available. */
const row = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}(?= |$)`) });
const exportButton = (page: Page) => button(page, 'Export');
const items = {
  profile: 'Print skills profile',
  gaps: 'Print gap report',
  png: 'Radar chart as PNG',
  svg: 'Radar chart as SVG',
};
const choice = (page: Page, group: string, name: 'Role' | 'Rating') =>
  page
    .getByRole('group', { name: group, exact: true })
    .getByRole('combobox', { name, exact: true });

async function goTo(page: Page, section: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: section, exact: true }).click();
  await page.getByRole('heading', { level: 2, name: section, exact: true }).waitFor();
}

async function openAt(page: Page, map: SkillsMap, section: string): Promise<void> {
  await openFile(page, map);
  await goTo(page, section);
}

async function download(page: Page, from: Locator): Promise<{ name: string; data: Buffer }> {
  const started = page.waitForEvent('download');
  await clickWithFocus(from);
  const item = await started;
  return { name: item.suggestedFilename(), data: await readFile(await item.path()) };
}

for (const { locale, label, rows, gapSides } of [
  {
    locale: 'nl-NL',
    label: 'Exporteren',
    rows: [
      ['Skillsprofiel afdrukken', 'Planner, gewenst'],
      ['Gaprapport afdrukken', 'Van: Planner, huidig. Naar: Planner, gewenst.'],
      ['Spinnenweb als PNG', 'Van: Planner, huidig. Naar: Planner, gewenst.'],
      ['Spinnenweb als SVG', 'Van: Planner, huidig. Naar: Planner, gewenst.'],
    ],
    gapSides: 'Van en Naar zijn gelijk.',
  },
  {
    locale: 'en-GB',
    label: 'Export',
    rows: [
      ['Print skills profile', 'Planner, desired'],
      ['Print gap report', 'From: Planner, current. To: Planner, desired.'],
      ['Radar chart as PNG', 'From: Planner, current. To: Planner, desired.'],
      ['Radar chart as SVG', 'From: Planner, current. To: Planner, desired.'],
    ],
    gapSides: 'From and To are the same.',
  },
] as const) {
  for (const width of [1440, 1024, 390, 360]) {
    test.describe(`the export menu in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      const list = (page: Page) => page.getByRole('list').filter({ has: row(page, rows[0][0]) });
      const expectGood = async (page: Page) => {
        expect(await measureOverflow(page)).toBe(0);
        const box = await list(page).boundingBox();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
        await expectAccessible(page);
      };

      test('shows what there is to export, and of which role', async ({ page }) => {
        await openFile(page, workshop);
        await button(page, label).click();
        await expect(list(page).getByRole('button')).toHaveCount(rows.length);
        for (const [name, choices] of rows) {
          await expect(row(page, name)).toBeEnabled();
          await expect(row(page, name)).toHaveAccessibleName(`${name} ${choices}`);
          await expect(list(page).getByText(name)).toBeVisible();
          const tall = await row(page, name).boundingBox();
          expect(tall?.height).toBeGreaterThanOrEqual(width < 768 ? 44 : 36);
        }
        await expectGood(page);
      });

      test('tells why something is not available', async ({ page }) => {
        await openFile(page, workshop);
        await page.goto('./#gaps');
        await page.getByRole('main').getByRole('combobox').nth(3).selectOption({ index: 0 });
        await button(page, label).click();
        await expect(row(page, rows[0][0])).toBeEnabled();
        for (const [name] of rows.slice(1)) {
          await expect(row(page, name)).toBeDisabled();
          await expect(row(page, name)).toHaveAccessibleName(new RegExp(` ${gapSides}$`));
        }
        await expect(list(page).getByText(gapSides)).toHaveCount(3);
        await expect(list(page).getByText(gapSides).first()).toBeVisible();
        await expectGood(page);
      });

      test('fits with long names', async ({ page }) => {
        const long = 'Onderhoudswerkzaamhedencoördinatie'.repeat(6).slice(0, limits.nameLength);
        await openFile(page, {
          ...workshop,
          roles: workshop.roles.map((role) => ({ ...role, name: long })),
        });
        await button(page, label).click();
        await expect(row(page, rows[0][0])).toHaveAccessibleName(
          new RegExp(`^${rows[0][0]} ${long} \\(1\\), `),
        );
        // The last row can be reached.
        await row(page, rows[3][0]).scrollIntoViewIfNeeded();
        await expect(row(page, rows[3][0])).toBeInViewport({ ratio: 0.5 });
        await expectGood(page);
      });
    });
  }
}

test('is not available without a mapping', async ({ page }) => {
  await page.goto('./');
  await expect(button(page, 'New mapping')).toBeVisible();
  await expect(exportButton(page)).toBeDisabled();
});

test('tells step by step what is needed first', async ({ page }) => {
  await startMapping(page);
  const expectReasons = async (profile: string | undefined, gaps: string, chart = gaps) => {
    await exportButton(page).click();
    const reasons = [profile, gaps, chart, chart];
    for (const [index, name] of Object.values(items).entries()) {
      const reason = reasons[index];
      if (!reason) {
        await expect(row(page, name)).toBeEnabled();
        continue;
      }
      await expect(row(page, name)).toBeDisabled();
      await expect(row(page, name)).toHaveAccessibleName(new RegExp(` ${reason}$`));
      await expect(row(page, name)).toContainText(reason);
    }
    await page.keyboard.press('Escape');
    await expect(row(page, items.png)).toBeHidden();
  };
  await expectReasons('There are no skills yet.', 'There are no skills yet.');
  for (const name of ['Baking', 'Selling']) {
    await page.getByRole('textbox', { name: 'New skill' }).fill(name);
    await page.keyboard.press('Enter');
  }
  await expectReasons('There are no roles yet.', 'There are no roles yet.');
  await goTo(page, 'Mapping');
  await page.getByRole('textbox', { name: 'New role' }).fill('Baker');
  await page.keyboard.press('Enter');
  await expectReasons(undefined, 'Nothing is rated yet.');
  await page
    .getByRole('combobox', { name: 'Baking, Baker, desired', exact: true })
    .selectOption({ index: 1 });
  await exportButton(page).click();
  await expect(row(page, items.gaps)).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(row(page, items.gaps)).toBeHidden();
  await exportButton(page).click();
  await expect(row(page, items.png)).toBeDisabled();
  await expect(row(page, items.png)).toContainText('This needs at least 3 skills.');
});

test('tells that too few skills are chosen for the chart', async ({ page }) => {
  await openAt(page, workshop, 'Skills profile');
  await button(page, 'Skills in the radar chart').click();
  await button(page, 'Hide all').click();
  await exportButton(page).click();
  await expect(row(page, items.gaps)).toBeEnabled();
  for (const name of [items.png, items.svg]) {
    await expect(row(page, name)).toBeDisabled();
    await expect(row(page, name)).toContainText('Choose at least 3 skills for the radar chart.');
  }
});

test('works with only the keyboard', async ({ page }) => {
  await openAt(page, workshop, 'Levels');
  await page.getByRole('heading', { level: 2 }).click();
  await tabTo(page, exportButton(page), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(row(page, items.profile)).toBeVisible();
  for (const name of Object.values(items)) {
    await pressTab(page);
    await expect(row(page, name)).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(row(page, items.svg)).toBeHidden();
  await expect(exportButton(page)).toBeFocused();

  // An open menu must not cover the next element that gets focus.
  await page.keyboard.press('Space');
  await expect(row(page, items.svg)).toBeVisible();
  for (let step = 0; step < 5; step += 1) await pressTab(page);
  await expect(row(page, items.svg)).toBeHidden();
  await expect(exportButton(page)).not.toBeFocused();

  await exportButton(page).focus();
  await page.keyboard.press('Enter');
  await pressTab(page);
  await pressTab(page);
  await page.keyboard.press('Enter');
  await expect(row(page, items.gaps)).toBeHidden();
  await expect(exportButton(page)).toBeFocused();
  expect((await readPrintCalls(page)).map((call) => call?.title)).toEqual([
    'Gap report – Workshop',
  ]);

  await page.keyboard.press('Enter');
  for (let step = 0; step < 3; step += 1) await pressTab(page);
  await expect(row(page, items.png)).toBeFocused();
  const started = page.waitForEvent('download');
  await page.keyboard.press('Space');
  expect((await started).suggestedFilename()).toBe('Workshop.png');
  await expect(exportButton(page)).toBeFocused();
});

test('closes with a click elsewhere, and when the other menu opens', async ({ page }) => {
  await openFile(page, workshop);
  await exportButton(page).click();
  await expect(row(page, items.png)).toBeVisible();
  await page.getByRole('heading', { level: 2 }).click();
  await expect(row(page, items.png)).toBeHidden();
  await exportButton(page).click();
  await button(page, 'Menu').click();
  await expect(row(page, items.png)).toBeHidden();
  await expect(button(page, 'Make a copy')).toBeVisible();
});

test('prints from another part, with the choices of the user', async ({ page }) => {
  await openAt(page, workshop, 'Skills profile');
  await choice(page, 'Profile of', 'Role').selectOption({ label: 'Supervisor' });
  await goTo(page, 'Gap analysis');
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await button(page, 'Largest gap first').click();
  await goTo(page, 'Levels');

  await exportButton(page).click();
  await expect(row(page, items.profile)).toHaveAccessibleName(
    `${items.profile} Supervisor, desired`,
  );
  await expect(row(page, items.gaps)).toHaveAccessibleName(
    `${items.gaps} From: Planner, current. To: Supervisor, desired.`,
  );
  await row(page, items.profile).click();
  await clickWithFocus(exportButton(page));
  await clickWithFocus(row(page, items.gaps));
  const calls = await readPrintCalls(page);
  expect(calls.map((call) => call?.title)).toEqual([
    'Skills profile – Workshop',
    'Gap report – Workshop',
  ]);
  const [profile, gaps] = calls.map((call) => call?.lines.join(' ') ?? '');
  expect(profile).toContain('Role: Supervisor');
  expect(profile).toContain('Improves the procedure');
  expect(gaps).toContain('To: Supervisor, desired');
  expect(gaps).toContain('Total gap: 6 levels');
  // Largest gap first: 3, 2 and 1
  expect(gaps).toMatch(/Gap 3: .*Gap 2: .*Gap 1: /);

  await expect(page).toHaveTitle('Levels – SkillsMap Studio');
  await expect(page.locator('article')).toHaveCount(0);
  await expect(exportButton(page)).toBeFocused();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), workshop);
});

test('gives the same images as the buttons of the chart', async ({ page }) => {
  await openAt(page, workshop, 'Gap analysis');
  await choice(page, 'To', 'Role').selectOption({ label: 'Supervisor' });
  await button(page, 'Skills in the radar chart').click();
  await page.getByRole('checkbox', { name: 'Planning', exact: true }).uncheck();
  const png = await download(page, button(page, 'Download PNG'));
  const svg = await download(page, button(page, 'Download SVG'));
  expect(svg.data.toString('utf8')).toContain('5 of 6 skills');

  for (const section of ['Gap analysis', 'Skills', 'Skills profile']) {
    await goTo(page, section);
    for (const [item, original] of [
      [items.png, png],
      [items.svg, svg],
    ] as const) {
      await clickWithFocus(exportButton(page));
      const image = await download(page, row(page, item));
      expect(image.name).toBe(original.name);
      expect(image.data.equals(original.data)).toBe(true);
      await expect(row(page, item)).toBeHidden();
      await expect(exportButton(page)).toBeFocused();
    }
  }
});

test('explains everywhere that an image did not work', async ({ page }) => {
  await openAt(page, workshop, 'Skills');
  let downloads = 0;
  page.on('download', () => (downloads += 1));
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(null);
  });
  await clickWithFocus(exportButton(page));
  await clickWithFocus(row(page, items.png));
  const message = page.getByRole('dialog', { name: 'The image was not downloaded' });
  await expect(message).toContainText(
    'The image could not be made. Nothing was downloaded. Try again.',
  );
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(message).toBeHidden();
  await expect(exportButton(page)).toBeFocused();
  expect(downloads).toBe(0);

  // The other kind still works.
  await exportButton(page).click();
  expect((await download(page, row(page, items.svg))).name).toBe('Workshop.svg');
  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('Refused');
    };
  });
  await exportButton(page).click();
  await row(page, items.svg).click();
  await expect(message).toContainText('The download could not start. Try again.');
  await message.getByRole('button', { name: 'Close' }).click();
  await expect(message).toBeHidden();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
});

test('follows a change of the mapping and its undo', async ({ page }) => {
  await openAt(page, workshop, 'Mapping');
  await button(page, 'Roles (2)').click();
  await page.getByRole('textbox', { name: 'Name' }).first().fill('Scheduler');
  await exportButton(page).click();
  await expect(row(page, items.profile)).toHaveAccessibleName(
    `${items.profile} Scheduler, desired`,
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('ControlOrMeta+z');
  await exportButton(page).click();
  await expect(row(page, items.profile)).toHaveAccessibleName(`${items.profile} Planner, desired`);
});

test('gives one image and one report for a double click', async ({ page }) => {
  await openFile(page, workshop);
  const names: string[] = [];
  page.on('download', (item) => names.push(item.suggestedFilename()));
  await exportButton(page).click();
  await row(page, items.png).dblclick();
  await expect.poll(() => names).toEqual(['Workshop.png']);
  await page.keyboard.press('Escape');
  await exportButton(page).click();
  await row(page, items.gaps).dblclick();
  expect(await readPrintCalls(page)).toHaveLength(1);
  expect(names).toHaveLength(1);
});

test('shows HTML in the name of a role as text', async ({ page }) => {
  const markup = '<img src=x onerror=alert(1)>';
  await openFile(page, {
    ...workshop,
    roles: workshop.roles.map((role, index) => ({
      ...role,
      id: testId(980 + index),
      name: index === 0 ? markup : role.name,
    })),
  });
  await exportButton(page).click();
  await expect(row(page, items.profile)).toHaveAccessibleName(
    `${items.profile} ${markup}, desired`,
  );
  await expect(page.getByRole('img')).toHaveCount(0);
});
