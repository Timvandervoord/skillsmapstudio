import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { downloadRoute, pickerRoute, startMapping } from './helpers';

// Only real clicks and key presses, because `fill` also works on a field that a user cannot reach.

const example = readFileSync('src/core/fixtures/skills-map-1.0.json', 'utf8');

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('textbox', { name: 'Title of the mapping' });
const description = (page: Page) =>
  page.getByRole('textbox', { name: 'Description of the mapping' });
const status = (page: Page) => page.getByRole('group', { name: 'Actions' }).getByRole('status');
const notices = (page: Page) => page.getByRole('status', { name: 'Notices' });
const section = (page: Page) => page.getByRole('heading', { level: 2 });
const dock = (page: Page) => page.getByRole('navigation');

async function typeTitle(page: Page, text: string): Promise<void> {
  await title(page).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
}

/** Presses Tab until something has the focus, as someone without a mouse does. */
async function tabTo(page: Page, target: ReturnType<typeof button>): Promise<void> {
  for (let step = 0; step < 25; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('The Tab key does not reach this element');
}

test('goes from the start window to a saved file and back with only the keyboard', async ({
  page,
}) => {
  await downloadRoute.prepare(page);
  await page.goto('./');
  await tabTo(page, button(page, 'New mapping'));
  await page.keyboard.press('Enter');
  await tabTo(page, title(page));
  await page.keyboard.type('Bakery');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Everyone in the shop');
  await expect(description(page)).toHaveValue('Everyone in the shop');

  await tabTo(page, button(page, 'Save'));
  const file = await downloadRoute.save(page, () => page.keyboard.press('Enter'));
  await expect(status(page)).toHaveText('Saved in a file');

  await tabTo(page, button(page, 'Menu'));
  await page.keyboard.press('Enter');
  await tabTo(page, button(page, 'New'));
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveValue('');
  await expect(button(page, 'Menu')).toBeFocused();

  await page.keyboard.press('Enter');
  await tabTo(page, button(page, 'Open'));
  await downloadRoute.open(page, file.text, () => page.keyboard.press('Enter'));
  await expect(title(page)).toHaveValue('Bakery');
  await expect(description(page)).toHaveValue('Everyone in the shop');
});

test('saves first and then still lets the user choose a file to open', async ({ page }) => {
  await downloadRoute.prepare(page);
  await startMapping(page);
  await typeTitle(page, 'Bakery');
  await button(page, 'Menu').click();
  await button(page, 'Open').click();
  const question = page.getByRole('dialog', { name: 'Save your mapping first?' });
  const saved = page.waitForEvent('download');
  await downloadRoute.open(page, example, () =>
    question.getByRole('button', { name: 'Save', exact: true }).click(),
  );
  expect((await saved).suggestedFilename()).toBe('Bakery.skillsmap.json');
  await expect(title(page)).toHaveValue('Bakery de Korenbloem 🥐');
  await expect(status(page)).toHaveText('Saved in a file');
});

test('asks for a place again after a reload', async ({ page }) => {
  await pickerRoute.prepare(page);
  await startMapping(page);
  await typeTitle(page, 'Bakery');
  await pickerRoute.save(page, () => button(page, 'Save').click());
  await expect(status(page)).toHaveText('Saved in a file');
  await page.reload();
  await expect(status(page)).toHaveText('Saved in a file');
  await typeTitle(page, 'Bakery 2');
  const file = await pickerRoute.save(page, () => button(page, 'Save').click());
  expect(file.name).toBe('Bakery 2.skillsmap.json');
  expect(await page.evaluate(() => window.fakePickers.saveCount)).toBe(1);
});

test('keeps the work with the back and forward buttons, also behind a question', async ({
  page,
}) => {
  await startMapping(page);
  await typeTitle(page, 'Bakery');
  await dock(page).getByRole('link', { name: 'Levels' }).click();
  await expect(section(page)).toHaveText('Levels');
  await page.goBack();
  await expect(section(page)).toHaveText('Skills');
  await expect(title(page)).toHaveValue('Bakery');
  await page.goForward();
  await expect(section(page)).toHaveText('Levels');
  await expect(title(page)).toHaveValue('Bakery');

  await button(page, 'Menu').click();
  await button(page, 'New').click();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 2, includeHidden: true }).first()).toHaveText(
    'Skills',
  );
  await expect(page.getByRole('dialog', { name: 'Save your mapping first?' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveValue('Bakery');
  await expect(button(page, 'Undo')).toBeEnabled();
});

test('shows a title with HTML and emoji as plain text', async ({ page }) => {
  await startMapping(page);
  const text = '<img src=x onerror=alert(1)> 👩🏽‍🍳';
  await title(page).click();
  await page.keyboard.insertText(text);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(text);
  await expect(page.getByRole('main').getByRole('img')).toHaveCount(0);
  await page.reload();
  await expect(title(page)).toHaveValue(text);
});

test('leaves the kept work alone when the first tab closes before the second', async ({
  page,
  context,
}) => {
  await startMapping(page);
  await typeTitle(page, 'First tab');
  // The next tab sees it only when it is stored, and closing a page from a test does not wait.
  await page.reload();
  await expect(title(page)).toHaveValue('First tab');

  const second = await context.newPage();
  await startMapping(second);
  await typeTitle(second, 'Second tab');
  await page.close();
  await second.keyboard.type(' goes on');
  await expect(title(second)).toHaveValue('Second tab goes on');
  await expect(notices(second)).toContainText('already open in another tab');

  // The browser warns first, because this work is not in a file.
  const warned = second.waitForEvent('dialog');
  const closed = second.waitForEvent('close');
  await second.close({ runBeforeUnload: true });
  const warning = await warned;
  expect(warning.type()).toBe('beforeunload');
  await warning.accept();
  await closed;

  const third = await context.newPage();
  await third.goto('./');
  await expect(title(third)).toHaveValue('First tab');
  await expect(notices(third)).toBeEmpty();
});
