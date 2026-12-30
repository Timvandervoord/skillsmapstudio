import { expect, type Locator, type Page, test as base } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { downloadRoute, expectFocusOfClick, pressTab } from './helpers';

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

// Low, so that also the levels of a new mapping are longer than the window.
test.use({
  contextOptions: { reducedMotion: 'reduce' },
  viewport: { width: 1440, height: 500 },
});

const exampleTitle = 'Example: roles in lifelong learning';
const exampleFile = readFileSync('src/examples/lifelong-learning.en.skillsmap.json', 'utf8');
const distance = 300;

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('textbox', { name: 'Title of the mapping' });
const question = (page: Page) => page.getByRole('dialog', { name: 'Save your mapping first?' });
const dockLink = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true });
const readPosition = (page: Page) => page.evaluate(() => scrollY);

/** Clicks where the element is. `locator.click()` can scroll the page, and that is what we measure. */
async function press(page: Page, target: Locator): Promise<void> {
  await expect(target).toBeVisible();
  const box = await target.boundingBox();
  if (!box) throw new Error('The element has no place on the screen');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function chooseInMenu(page: Page, name: string): Promise<void> {
  await press(page, button(page, 'Menu'));
  await press(page, button(page, name));
}

async function openExample(page: Page, hash: string): Promise<void> {
  await downloadRoute.prepare(page);
  await page.goto(`./${hash}`);
  await button(page, 'View the example').click();
  await expect(title(page)).toHaveValue(exampleTitle);
}

async function scrollDown(page: Page): Promise<void> {
  await page.mouse.move(700, 250);
  await page.mouse.wheel(0, distance);
  await expect.poll(() => readPosition(page)).toBe(distance);
}

/** Also waits for the next frames, in which a late change would show. */
async function expectSamePosition(page: Page): Promise<void> {
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  expect(await readPosition(page)).toBe(distance);
}

async function expectLongPageAtTop(page: Page): Promise<void> {
  await expect.poll(() => readPosition(page)).toBe(0);
  // Otherwise the page would be at the top anyway.
  const room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  expect(room).toBeGreaterThan(distance);
}

for (const width of [1440, 390]) {
  test(`starts another section at the top after a click, ${width} px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 500 });
    await openExample(page, '#gaps');
    await page.mouse.move(width / 2, 250);
    await page.mouse.wheel(0, distance);
    await expect.poll(() => readPosition(page)).toBe(distance);
    await press(page, dockLink(page, 'Skills profile'));
    await expect(page.getByRole('heading', { level: 2, name: 'Skills profile' })).toBeVisible();
    await expectLongPageAtTop(page);
    await expectFocusOfClick(dockLink(page, 'Skills profile'));
  });
}

test('starts another section at the top after Enter', async ({ page }) => {
  await openExample(page, '#gaps');
  await scrollDown(page);
  await press(page, dockLink(page, 'Gap analysis'));
  await pressTab(page);
  await expect(dockLink(page, 'Levels')).toBeFocused();
  // The browser itself scrolls a little when Tab gives the dock the focus.
  expect(await readPosition(page)).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'Levels' })).toBeVisible();
  await expectLongPageAtTop(page);
  await expect(dockLink(page, 'Levels')).toBeFocused();
});

test('starts another mapping from the menu at the top', async ({ page }) => {
  await openExample(page, '#levels');
  await scrollDown(page);
  await chooseInMenu(page, 'New');
  await expect(title(page)).toHaveValue('');
  await expectLongPageAtTop(page);

  await scrollDown(page);
  await chooseInMenu(page, 'Example');
  await expect(title(page)).toHaveValue(exampleTitle);
  await expectLongPageAtTop(page);

  await scrollDown(page);
  const other = exampleFile.replace(exampleTitle, 'Workshop');
  await downloadRoute.open(page, other, () => chooseInMenu(page, 'Open'));
  await expect(title(page)).toHaveValue('Workshop');
  await expectLongPageAtTop(page);
});

test('goes to the top only when the unsaved work is really replaced', async ({ page }) => {
  await openExample(page, '#levels');
  await title(page).fill('Workshop');
  await scrollDown(page);
  await chooseInMenu(page, 'Example');
  await press(page, question(page).getByRole('button', { name: 'Cancel', exact: true }));
  await expect(question(page)).toBeHidden();
  await expect(title(page)).toHaveValue('Workshop');
  await expectSamePosition(page);

  await chooseInMenu(page, 'Example');
  await press(page, question(page).getByRole('button', { name: 'Do not save', exact: true }));
  await expect(title(page)).toHaveValue(exampleTitle);
  await expectLongPageAtTop(page);
});

test('keeps the place in the same section, in a copy and after undo', async ({ page }) => {
  await openExample(page, '#gaps');
  await scrollDown(page);
  await press(page, dockLink(page, 'Gap analysis'));
  await expectSamePosition(page);

  await chooseInMenu(page, 'Make a copy');
  await expect(title(page)).toHaveValue(`Copy of ${exampleTitle}`);
  await expectSamePosition(page);

  await title(page).fill('Workshop');
  await page.evaluate(() => scrollTo(0, 0));
  await scrollDown(page);
  await press(page, button(page, 'Undo'));
  await expect(title(page)).toHaveValue(`Copy of ${exampleTitle}`);
  await expectSamePosition(page);
});
