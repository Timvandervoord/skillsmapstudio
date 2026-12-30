import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { limits } from '../../src/core/limits';
import {
  downloadRoute,
  expectAccessible,
  isChromium,
  pickerRoute,
  replaceAutosave,
  startMapping,
} from './helpers';
import { test } from './text-size';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const example = readFileSync('src/core/fixtures/skills-map-1.0.json', 'utf8');
const newerExample = example.replace('"minor": 0', '"minor": 9, "patch": 1');

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('textbox', { name: 'Title of the mapping' });
const description = (page: Page) =>
  page.getByRole('textbox', { name: 'Description of the mapping' });
const status = (page: Page) => page.getByRole('group', { name: 'Actions' }).getByRole('status');

/** Files go here in the way that this browser has. */
const routeOf = (page: Page) => (isChromium(page) ? pickerRoute : downloadRoute);

async function setPickers(page: Page, behaviour: Partial<Window['fakePickers']>): Promise<void> {
  await page.evaluate((values) => Object.assign(window.fakePickers, values), behaviour);
}

async function chooseInMenuWithKeyboard(page: Page, name: string): Promise<void> {
  await button(page, 'Menu').focus();
  await page.keyboard.press('Enter');
  await button(page, name).focus();
  await page.keyboard.press('Enter');
}

/** Makes every part of the app that has text fields impossible to show. */
async function breakFields(page: Page): Promise<void> {
  // This is how Svelte makes elements, so it cannot make the fields any more.
  await page.evaluate(() => {
    const { importNode } = Document.prototype;
    Object.assign(Document.prototype, {
      importNode(this: Document, node: Node, deep: boolean) {
        const isElement = node instanceof DocumentFragment || node instanceof Element;
        if (isElement && node.querySelector('textarea')) throw new Error('Cannot be shown');
        return importNode.call(this, node, deep);
      },
    });
    addEventListener('repair', () => Object.assign(Document.prototype, { importNode }));
  });
}

async function repairFields(page: Page): Promise<void> {
  await page.evaluate(() => dispatchEvent(new Event('repair')));
}

/** How to get each question, what the first answer does, and where the focus returns. */
const questions: {
  heading: string;
  /** This question only comes in browsers that can write to a file again. */
  onlyPicker?: boolean;
  ask: (page: Page) => Promise<void>;
  opener: string;
  /** The titles after cancelling and after the first answer. */
  cancelled: string;
  answered: string;
}[] = [
  {
    heading: 'Save your mapping first?',
    ask: (page) => chooseInMenuWithKeyboard(page, 'New'),
    opener: 'Menu',
    cancelled: 'Bakery',
    answered: '',
  },
  {
    heading: 'Open this file?',
    ask: async (page) => {
      await routeOf(page).save(page, () => page.keyboard.press('ControlOrMeta+s'));
      await expect(status(page)).toHaveText('Saved in a file');
      await routeOf(page).open(page, newerExample, () => chooseInMenuWithKeyboard(page, 'Open'));
    },
    opener: 'Menu',
    cancelled: 'Bakery',
    answered: 'Bakery de Korenbloem 🥐',
  },
  {
    heading: 'Choose a file',
    onlyPicker: true,
    ask: async (page) => {
      await pickerRoute.save(page, () => page.keyboard.press('ControlOrMeta+s'));
      await expect(status(page)).toHaveText('Saved in a file');
      await setPickers(page, { open: 'refuse' });
      await pickerRoute.open(page, example, () => chooseInMenuWithKeyboard(page, 'Open'));
      await expect(page.getByRole('dialog')).toBeVisible();
      await setPickers(page, { open: 'work' });
    },
    opener: 'Menu',
    cancelled: 'Bakery',
    answered: 'Bakery de Korenbloem 🥐',
  },
  {
    heading: 'Your mapping was not saved',
    onlyPicker: true,
    ask: async (page) => {
      await setPickers(page, { write: 'break' });
      await button(page, 'Save').focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText('that file can be empty now');
      await setPickers(page, { write: 'work' });
    },
    opener: 'Save',
    cancelled: 'Bakery',
    answered: 'Bakery',
  },
];

for (const { heading, onlyPicker, ask, opener, cancelled, answered } of questions) {
  test(`asks "${heading}" with only the keyboard`, async ({ page }) => {
    await (onlyPicker ? pickerRoute : routeOf(page)).prepare(page);
    await startMapping(page);
    await title(page).fill('Bakery');
    const question = page.getByRole('dialog', { name: heading });

    await ask(page);
    await expect(question).toBeVisible();
    await expect(question.getByRole('button').first()).toBeFocused();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(question).toBeHidden();
    await expect(title(page)).toHaveValue(cancelled);
    await expect(button(page, opener)).toBeFocused();

    // Cancelling was an answer, so the same action asks again.
    await title(page).press('End');
    await page.keyboard.type('!');
    await page.keyboard.press('Backspace');
    await ask(page);
    await expect(question).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(question).toBeHidden();
    await expect(title(page)).toHaveValue(answered);
  });
}

test('discards the work only when the user says so', async ({ page }) => {
  await startMapping(page);
  await title(page).fill('Bakery');
  await chooseInMenuWithKeyboard(page, 'New');
  await button(page, 'Cancel').click();
  await expect(title(page)).toHaveValue('Bakery');
  await chooseInMenuWithKeyboard(page, 'New');
  await button(page, 'Do not save').click();
  await expect(title(page)).toHaveValue('');
});

test('changes nothing when the user cancels choosing a file', async ({ page }) => {
  await pickerRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  await setPickers(page, { save: 'cancel', open: 'cancel' });
  await button(page, 'Save').click();
  await expect(status(page)).toHaveText('Not saved in a file');
  await chooseInMenuWithKeyboard(page, 'New');
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(title(page)).toHaveValue('Bakery');
});

test('offers another place when the file cannot be written again', async ({ page }) => {
  await pickerRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  await pickerRoute.save(page, () => button(page, 'Save').click());
  await title(page).fill('Bakery 2');
  await setPickers(page, { write: 'refuse' });
  await button(page, 'Save').click();

  const question = page.getByRole('dialog', { name: 'Your mapping was not saved' });
  await expect(question).toContainText('not allowed to write');
  await expect(question).toContainText('still has its old content');
  await expectAccessible(page);
  await setPickers(page, { write: 'work' });
  const file = await pickerRoute.save(page, () => button(page, 'Save in another place').click());
  expect(file.name).toBe('Bakery 2.skillsmap.json');
  await expect(status(page)).toHaveText('Saved in a file');
});

test('asks before opening a kept mapping of a newer version', async ({ page }) => {
  await downloadRoute.prepare(page);
  await page.goto('./');
  await replaceAutosave(page, { text: newerExample, status: 'saved' });
  await page.reload();
  const question = page.getByRole('dialog', { name: 'Open the mapping that the browser kept?' });
  await expect(question).toContainText('information that this version does not know');
  await expectAccessible(page);

  // Cancelling does not lose anything: first everything goes into a file.
  await page.keyboard.press('Escape');
  const file = await downloadRoute.save(page, () => button(page, 'Save the content').click());
  expect(file.text).toBe(newerExample);

  await page.reload();
  await expect(question).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveValue('Bakery de Korenbloem 🥐');
});

test('edits the title and the description after a click', async ({ page }) => {
  await startMapping(page);
  await title(page).click({ timeout: 2000 });
  await page.keyboard.type('Bakery');
  await description(page).click({ timeout: 2000 });
  await page.keyboard.type('Shop');
  await expect(title(page)).toHaveValue('Bakery');
  await expect(description(page)).toHaveValue('Shop');
});

test('starts a new step after leaving the field', async ({ page }) => {
  await startMapping(page);
  await title(page).click();
  await page.keyboard.type('Bakery');
  await description(page).click();
  await title(page).click();
  await page.keyboard.press('End');
  await page.keyboard.type(' shop');
  await expect(title(page)).toHaveValue('Bakery shop');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(title(page)).toHaveValue('Bakery');
});

test('keeps the focus when there is nothing left to undo or redo', async ({ page }) => {
  await startMapping(page);
  await title(page).fill('Bakery');
  for (const name of ['Undo', 'Redo']) {
    await button(page, name).focus();
    await page.keyboard.press('Enter');
    await expect(button(page, name)).toHaveAttribute('aria-disabled', 'true');
    await expect(button(page, name)).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveValue('Bakery');
});

test('undoes and redoes with buttons and keys, one field at a time', async ({ page }) => {
  await startMapping(page);
  await expect(button(page, 'Undo')).toBeDisabled();
  await title(page).pressSequentially('Bakery');
  await description(page).pressSequentially('Shop');

  // In the field that has the focus, but for the whole mapping
  await page.keyboard.press('ControlOrMeta+z');
  await expect(description(page)).toHaveValue('');
  await expect(title(page)).toHaveValue('Bakery');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(title(page)).toHaveValue('');
  await expect(status(page)).toHaveText('No changes yet');
  await expect(button(page, 'Undo')).toBeDisabled();

  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(title(page)).toHaveValue('Bakery');
  await expect(description(page)).toHaveValue('');
  await button(page, 'Redo').click();
  await expect(description(page)).toHaveValue('Shop');
  await expect(button(page, 'Redo')).toBeDisabled();
  await button(page, 'Undo').click();
  await expect(description(page)).toHaveValue('');
});

test('saves with the keyboard from a text field, but not behind a question', async ({ page }) => {
  const route = routeOf(page);
  await route.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  await route.save(page, () => title(page).press('ControlOrMeta+s'));
  await expect(status(page)).toHaveText('Saved in a file');

  await title(page).fill('Bakery 2');
  await chooseInMenuWithKeyboard(page, 'New');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+s');
  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveValue('Bakery 2');
  await expect(status(page)).toHaveText('Not saved in a file');
});

test('does nothing with the shortcuts behind a message', async ({ page }) => {
  const route = routeOf(page);
  await route.prepare(page);
  let downloads = 0;
  page.on('download', () => (downloads += 1));
  await startMapping(page);
  await title(page).fill('Bakery');
  await route.open(page, '{', async () => {
    await chooseInMenuWithKeyboard(page, 'Open');
    await button(page, 'Do not save').click();
  });
  const message = page.getByRole('dialog', { name: 'The file was not opened' });
  await expect(message).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+s');
  await page.keyboard.press('Escape');
  await expect(message).toBeHidden();
  await expect(title(page)).toHaveValue('Bakery');
  if (isChromium(page)) {
    expect(await page.evaluate(() => window.fakePickers.saveCount)).toBe(0);
    return;
  }
  // A late download would come before this one.
  await route.save(page, () => page.keyboard.press('ControlOrMeta+s'));
  expect(downloads).toBe(1);
});

test('does not answer the next question while the user holds Enter', async ({ page }) => {
  await pickerRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  await setPickers(page, { write: 'break' });
  await chooseInMenuWithKeyboard(page, 'New');
  await expect(page.getByRole('dialog', { name: 'Save your mapping first?' })).toBeVisible();
  await page.keyboard.down('Enter');
  const next = page.getByRole('dialog', { name: 'Your mapping was not saved' });
  await expect(next.getByRole('button').first()).toBeFocused();
  for (let count = 0; count < 5; count += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(next).toBeVisible();
  // Its first button would save again.
  expect(await page.evaluate(() => window.fakePickers.saveCount)).toBe(1);
});

test('saves once, however long or often the user presses', async ({ page }) => {
  await pickerRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  const countSaves = () => page.evaluate(() => window.fakePickers.saveCount);
  // Without a file to write to, every time that it saves asks for a place.
  await setPickers(page, { save: 'cancel' });

  await button(page, 'Save').dblclick();
  expect(await countSaves()).toBe(1);

  for (const key of ['s', 'Enter']) {
    await setPickers(page, { saveCount: 0 });
    await button(page, 'Save').focus();
    if (key === 's') await page.keyboard.down('ControlOrMeta');
    for (let count = 0; count < 5; count += 1) await page.keyboard.down(key);
    await page.keyboard.up(key);
    if (key === 's') await page.keyboard.up('ControlOrMeta');
    expect(await countSaves(), key).toBe(1);
  }
});

test('repeats undoing while the user holds the keys', async ({ page }) => {
  await startMapping(page);
  await title(page).fill('Bakery');
  await description(page).fill('Shop');
  await page.keyboard.down('ControlOrMeta');
  await page.keyboard.down('z');
  await page.keyboard.down('z');
  await page.keyboard.up('z');
  await page.keyboard.up('ControlOrMeta');
  await expect(title(page)).toHaveValue('');
});

test('keeps the browser from saving the page itself', async ({ page }) => {
  await page.goto('./');
  await expect(button(page, 'New mapping')).toBeVisible();
  await page.evaluate(() => {
    addEventListener('keydown', (event) => {
      if (event.key === 's') document.title = `prevented: ${event.defaultPrevented}`;
    });
  });
  await page.keyboard.press('ControlOrMeta+s');
  await expect(page).toHaveTitle('prevented: true');
});

for (const { width, height } of [
  { width: 1440, height: 900 },
  { width: 360, height: 640 },
]) {
  test.describe(`${width} px wide`, () => {
    test.use({ viewport: { width, height } });

    for (const place of ['start', 'middle', 'end'] as const) {
      test(`explains a refusal at the ${place} of a long description`, async ({ page }) => {
        await startMapping(page);
        const longest = 'Bread. '.repeat(limits.textLength).slice(0, limits.textLength);
        await description(page).click();
        await page.keyboard.insertText(longest);
        const position = { start: 0, middle: 2500, end: longest.length }[place];
        await description(page).evaluate((field: HTMLTextAreaElement, offset) => {
          field.setSelectionRange(offset, offset);
        }, position);

        const reason = page.getByText('The description can have up to 5000 characters.');
        for (const text of ['y', longest]) {
          await page.keyboard.insertText(text);
          await expect(reason).toBeInViewport({ ratio: 1 });
          // Neither the islands nor the dock cover it, or the line of 24 px above it.
          const isFree = await reason.evaluate((element) => {
            const { top, bottom } = element.getBoundingClientRect();
            const dock = document.querySelector('nav')?.getBoundingClientRect().top ?? 0;
            const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
            return top - 24 >= header && bottom <= dock ? 'free' : { header, top, bottom, dock };
          });
          expect(isFree).toBe('free');
          await expect(description(page)).toHaveValue(longest);
        }
        await expectAccessible(page);
        await description(page).blur();
        await expect(reason).toBeHidden();
      });
    }
  });
}

test('explains a refusal right below the line with the cursor', async ({ page }) => {
  await startMapping(page);
  const longest = 'Shop\n'.repeat(limits.textLength).slice(0, limits.textLength);
  await description(page).fill(longest);
  const reason = page.getByText('The description can have up to 5000 characters.');
  for (const line of [3, 15]) {
    await description(page).evaluate(
      (field: HTMLTextAreaElement, offset) => {
        field.setSelectionRange(offset, offset);
      },
      (line - 1) * 'Shop\n'.length,
    );
    await page.keyboard.type('y');
    await expect(reason).toBeVisible();
    const linesAbove = await reason.evaluate((element) => {
      const field = document.activeElement ?? document.body;
      const distance = element.getBoundingClientRect().top - field.getBoundingClientRect().top;
      return distance / parseFloat(getComputedStyle(field).lineHeight);
    });
    expect(linesAbove).toBeGreaterThanOrEqual(line);
    expect(linesAbove).toBeLessThan(line + 1);
  }
});

test('explains a refusal in a title of only spaces', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  await startMapping(page);
  const spaces = ' '.repeat(limits.nameLength);
  await title(page).fill(spaces);
  await title(page).evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(50, 50));
  await page.keyboard.type('y');
  await expect(page.getByText('A title can have up to 200 characters.')).toBeInViewport({
    ratio: 1,
  });
  await expect(title(page)).toHaveValue(spaces);
  expect(errors).toEqual([]);
});

test('shows the refusal of a title on top of the description', async ({ page }) => {
  await startMapping(page);
  await description(page).fill('Everyone in the shop and in the kitchen');
  await title(page).fill('x'.repeat(limits.nameLength + 1));
  const reason = page.getByText('A title can have up to 200 characters.');
  await expect(reason).toBeVisible();
  const isOnTop = await reason.evaluate((element) => {
    const { left, top, height } = element.getBoundingClientRect();
    return document.elementFromPoint(left + 20, top + height / 2) === element;
  });
  expect(isOnTop).toBe(true);
});

test('does not bring back an old refusal', async ({ page }) => {
  await startMapping(page);
  await title(page).fill('x'.repeat(limits.nameLength));
  await title(page).press('End');
  await page.keyboard.type('y');
  const reason = page.getByText('A title can have up to 200 characters.');
  await expect(reason).toBeVisible();
  await page.keyboard.press('ControlOrMeta+z');
  await expect(reason).toBeHidden();
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(title(page)).toHaveValue('x'.repeat(limits.nameLength));
  await expect(reason).toBeHidden();

  await title(page).press('End');
  await page.keyboard.type('y');
  await expect(reason).toBeVisible();
  await description(page).fill('Shop');
  await button(page, 'Undo').click();
  await expect(description(page)).toHaveValue('');
  await expect(reason).toBeHidden();
});

test('shows a title of only invisible characters as no title', async ({ page }) => {
  await startMapping(page);
  await title(page).fill('\u200b \u2060');
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText('Untitled mapping');
  await expect(heading).toHaveCSS('opacity', '1');
  await title(page).fill('Bakery');
  await expect(heading).toHaveCSS('opacity', '0');
});

test('asks about unsaved work in other words before making a copy', async ({ page }) => {
  await startMapping(page);
  await title(page).fill('Bakery');
  await chooseInMenuWithKeyboard(page, 'Make a copy');
  const question = page.getByRole('dialog', { name: 'Save your mapping first?' });
  await expect(question).toContainText('the changes are only in the copy');
  await expect(question).not.toContainText('disappears');
  await expectAccessible(page);
});

test('explains what a part needs first, and then shows it', async ({ page }) => {
  await downloadRoute.prepare(page);
  await startMapping(page);
  const main = page.getByRole('main');
  const link = (name: string) =>
    page.getByRole('navigation').getByRole('link', { name, exact: true });
  await expect(main).toContainText('No skills yet.');
  await link('Skills profile').click();
  await expect(main).toContainText('There are no roles yet.');

  await downloadRoute.open(page, example, () => chooseInMenuWithKeyboard(page, 'Open'));
  await expect(title(page)).toHaveValue('Bakery de Korenbloem 🥐');
  await link('Skills profile').click();
  await expect(main).toContainText('Profile of ');
  await expect(main).not.toContainText('There are no roles yet.');
  await link('Gap analysis').click();
  await expect(page.getByRole('table', { name: 'Gap for each skill' })).toBeVisible();
});

test.describe('on a small screen with large text', () => {
  test.use({ viewport: { width: 320, height: 568 }, textSize: 32 });

  test('opens a long message at its heading', async ({ page }) => {
    await downloadRoute.prepare(page);
    await startMapping(page);
    await downloadRoute.open(page, '{', () => chooseInMenuWithKeyboard(page, 'Open'));
    const heading = page.getByRole('heading', { name: 'The file was not opened' });
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Close')).toBeFocused();
  });
});

test('refuses a title that is too long and keeps the old one', async ({ page }) => {
  await startMapping(page);
  const longest = 'x'.repeat(limits.nameLength);
  await title(page).fill(longest);
  await title(page).evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(0, 0));
  await page.keyboard.type('y');
  await expect(title(page)).toHaveValue(longest);
  const reason = page.getByText('A title can have up to 200 characters.');
  await expect(reason).toBeVisible();
  await expectAccessible(page);

  // The cursor stays where it was.
  await page.keyboard.press('Delete');
  await page.keyboard.type('y');
  await expect(title(page)).toHaveValue(`y${longest.slice(1)}`);
  await expect(reason).toBeHidden();
});

test('puts the cursor back in the middle of a text after a refusal', async ({ page }) => {
  await startMapping(page);
  const longest = 'x'.repeat(limits.nameLength);
  await title(page).fill(longest);
  await title(page).evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(50, 50));
  await page.keyboard.type('y');
  await expect(page.getByText('A title can have up to 200 characters.')).toBeVisible();
  await page.keyboard.press('Delete');
  await page.keyboard.type('y');
  await expect(title(page)).toHaveValue(`${longest.slice(0, 50)}y${longest.slice(51)}`);
});

test('keeps the title on one line and the description on several', async ({ page }) => {
  await startMapping(page);
  await title(page).pressSequentially('Bakery\nshop');
  await expect(title(page)).toHaveValue('Bakeryshop');
  await title(page).fill('Bakery\nshop');
  await expect(title(page)).toHaveValue('Bakery shop');
  await description(page).pressSequentially('One\nTwo\n');
  await expect(description(page)).toHaveValue('One\nTwo\n');
});

test('keeps the menu usable when a part cannot be shown', async ({ page }) => {
  await downloadRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  await page.reload();
  await expect(title(page)).toHaveValue('Bakery');
  await breakFields(page);
  const dock = page.getByRole('navigation');
  await dock.getByRole('link', { name: 'Mapping' }).click();
  await expect(page.getByRole('heading', { name: 'This part cannot be shown' })).toBeVisible();
  await expectAccessible(page);
  const file = await downloadRoute.save(page, () => button(page, 'Save').click());
  expect(JSON.parse(file.text)).toMatchObject({ title: 'Bakery' });
  await button(page, 'Menu').click();
  await expect(button(page, 'Open')).toBeEnabled();
  await page.keyboard.press('Escape');

  await repairFields(page);
  await dock.getByRole('link', { name: 'Levels' }).click();
  await expect(title(page)).toHaveValue('Bakery');
});

test('tries again with another mapping when a part cannot be shown', async ({ page }) => {
  await downloadRoute.prepare(page);
  await startMapping(page);
  await breakFields(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Mapping' }).click();
  const heading = page.getByRole('heading', { name: 'This part cannot be shown' });
  await expect(heading).toBeVisible();
  await repairFields(page);
  await downloadRoute.open(page, example, () => chooseInMenuWithKeyboard(page, 'Open'));
  await expect(title(page)).toHaveValue('Bakery de Korenbloem 🥐');
  await expect(heading).toBeHidden();
});

for (const [locale, viewport] of [
  ['nl-NL', { width: 1440, height: 900 }],
  ['en-GB', { width: 320, height: 640 }],
] as const) {
  test.describe(`the start window in ${locale}, ${viewport.width} px wide`, () => {
    test.use({ locale, viewport });

    test('is accessible and fits', async ({ page }) => {
      await page.goto('./');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('SkillsMap Studio');
      await expectAccessible(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
      for (const choice of await page.getByRole('main').getByRole('button').all()) {
        const height = (await choice.boundingBox())?.height;
        expect(height).toBeGreaterThanOrEqual(viewport.width < 768 ? 44 : 36);
      }
    });
  });
}
