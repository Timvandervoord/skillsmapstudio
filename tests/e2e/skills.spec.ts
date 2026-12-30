import { expect, test, type Page } from '@playwright/test';
import { bakery, ids } from '../../src/core/fixtures/bakery';
import { createScale } from '../../src/core/fixtures/scale';
import { limits } from '../../src/core/limits';
import {
  downloadRoute,
  isChromium,
  expectAccessible,
  expectSameContent,
  measureOverflow,
  openFile,
  pickerRoute,
  pressTab,
  saveFile,
  skillNames as names,
  startMapping,
  tabTo,
} from './helpers';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const markup = '<img src=x onerror=alert(1)>';
const nameTooLong = 'This is too long. A name or title can have at most 200 characters.';
const oldNameReturns = 'If you leave the field, the old name comes back.';
const nameReturns = 'If you leave the field, the last valid name comes back.';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('textbox', { name: 'Title of the mapping' });
const newSkill = (page: Page) => page.getByRole('textbox', { name: 'New skill', exact: true });
const nameField = (page: Page) => page.getByRole('textbox', { name: 'Name of the skill' });
const question = (page: Page) => page.getByRole('dialog', { name: 'Remove this skill?' });
/** What screen readers announce after a change in the list. */
const announcement = (page: Page) => page.getByRole('main').getByRole('status');

async function addSkills(page: Page, ...skills: string[]): Promise<void> {
  await newSkill(page).focus();
  for (const skill of skills) {
    await page.keyboard.insertText(skill);
    await page.keyboard.press('Enter');
    await expect(newSkill(page)).toHaveValue('');
  }
}

test('adds, renames, moves and removes skills with only the keyboard', async ({ page }) => {
  await page.goto('./');
  await tabTo(page, button(page, 'New mapping'));
  await page.keyboard.press('Enter');
  await tabTo(page, newSkill(page));
  for (const name of ['Baking', 'Selling', 'Cleaning']) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
    await expect(newSkill(page)).toHaveValue('');
    await expect(newSkill(page)).toBeFocused();
  }
  await expect(names(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);
  await expect(announcement(page)).toHaveText('“Cleaning” was added at position 3 of 3.');

  await tabTo(page, button(page, 'Rename: Selling'), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(nameField(page)).toBeFocused();
  // The old name is selected, so typing replaces it.
  await page.keyboard.type('Serving');
  await page.keyboard.press('Enter');
  await expect(nameField(page)).toBeHidden();
  await expect(names(page)).toHaveText(['Baking', 'Serving', 'Cleaning']);
  await expect(button(page, 'Rename: Serving')).toBeFocused();

  await pressTab(page);
  await expect(button(page, 'Move up: Serving')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveText(['Serving', 'Baking', 'Cleaning']);
  await expect(button(page, 'Move up: Serving')).toBeFocused();
  await expect(announcement(page)).toHaveText('“Serving” is now at position 1 of 3.');
  // At the end of the list, the button stays but does nothing.
  await expect(button(page, 'Move up: Serving')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveText(['Serving', 'Baking', 'Cleaning']);

  await pressTab(page);
  for (const position of [2, 3]) {
    await page.keyboard.press('Space');
    await expect(announcement(page)).toHaveText(`“Serving” is now at position ${position} of 3.`);
    await expect(button(page, 'Move down: Serving')).toBeFocused();
  }
  await expect(names(page)).toHaveText(['Baking', 'Cleaning', 'Serving']);

  // The focus goes to the next skill, or else the previous one, or else the field.
  await tabTo(page, button(page, 'Remove: Baking'), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(button(page, 'Cleaning')).toBeFocused();
  await expect(announcement(page)).toHaveText('“Baking” was removed. Number of skills: 2.');
  await tabTo(page, button(page, 'Remove: Serving'));
  await page.keyboard.press('Enter');
  await expect(button(page, 'Cleaning')).toBeFocused();
  await tabTo(page, button(page, 'Remove: Cleaning'));
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveCount(0);
  await expect(newSkill(page)).toBeFocused();
  await expect(page.getByRole('main')).toContainText('No skills yet.');
});

test('stops renaming with Escape and keeps what was typed, as one step', async ({ page }) => {
  await startMapping(page);
  await addSkills(page, 'Baking', 'Selling');
  await button(page, 'Rename: Baking').click();
  await page.keyboard.type('Decorating');
  await page.keyboard.press('Escape');
  await expect(nameField(page)).toBeHidden();
  await expect(button(page, 'Rename: Decorating')).toBeFocused();
  await expect(names(page)).toHaveText(['Decorating', 'Selling']);
  await button(page, 'Undo').click();
  await expect(names(page)).toHaveText(['Baking', 'Selling']);
  await button(page, 'Undo').click();
  await expect(names(page)).toHaveText(['Baking']);
  await button(page, 'Redo').click();
  await button(page, 'Redo').click();
  await expect(names(page)).toHaveText(['Decorating', 'Selling']);
});

test('asks before removing a skill with content, and undo restores everything', async ({
  page,
}) => {
  await openFile(page, bakery);
  await button(page, 'Remove: Baking').focus();
  await page.keyboard.press('Enter');
  await expect(question(page)).toContainText(
    '“Baking” has 2 learning outcomes, 2 ratings and a description.',
  );
  await expect(question(page)).toContainText('Undo puts everything back.');
  await page.keyboard.press('Escape');
  await expect(question(page)).toBeHidden();
  await expect(button(page, 'Remove: Baking')).toBeFocused();
  await expect(names(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);
  expectSameContent(await saveFile(page), bakery);

  await button(page, 'Remove: Baking').click();
  await question(page).getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(names(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);

  await button(page, 'Remove: Baking').focus();
  await page.keyboard.press('Enter');
  await expect(question(page).getByRole('button', { name: 'Remove', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveText(['Selling', 'Cleaning']);
  await expect(button(page, 'Selling')).toBeFocused();
  // The file without the skill has nothing of it any more, also not in the ratings.
  expect(await saveFile(page)).not.toContain(ids.baking);

  await button(page, 'Undo').click();
  await expect(names(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);
  expectSameContent(await saveFile(page), bakery);
});

test('removes a skill without content immediately', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Remove: Cleaning').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(names(page)).toHaveText(['Baking', 'Selling']);
  await expect(button(page, 'Selling')).toBeFocused();
});

test('shows HTML in a name as text everywhere', async ({ page }) => {
  let alerts = 0;
  page.on('dialog', (dialog) => {
    alerts += 1;
    void dialog.dismiss();
  });
  const expectNoElement = async () => {
    await expect(page.locator('img, [onerror]')).toHaveCount(0);
    expect(alerts).toBe(0);
  };
  const [baking, ...others] = bakery.skills;
  if (!baking) throw new Error('The example has no skills');
  await openFile(page, { ...bakery, skills: [{ ...baking, name: markup }, ...others] });
  await expect(names(page).first()).toHaveText(markup);

  await button(page, `Remove: ${markup}`).click();
  await expect(question(page)).toContainText(`“${markup}” has 2 learning outcomes`);
  await expectNoElement();
  await page.keyboard.press('Enter');
  await expect(announcement(page)).toHaveText(`“${markup}” was removed. Number of skills: 2.`);
  await expectNoElement();

  await addSkills(page, markup);
  await expect(announcement(page)).toHaveText(`“${markup}” was added at position 3 of 3.`);
  await button(page, `Move up: ${markup}`).click();
  await expect(announcement(page)).toHaveText(`“${markup}” is now at position 2 of 3.`);
  await button(page, `Rename: ${markup}`).click();
  await expect(nameField(page)).toHaveValue(markup);
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveText(['Selling', markup, 'Cleaning']);
  await expectNoElement();
});

test('explains why a new skill needs a name', async ({ page }) => {
  await startMapping(page);
  const reason = page.getByRole('main').getByRole('alert').getByText('Enter a name.');
  for (const text of ['', '   ', '\u200b']) {
    await newSkill(page).fill(text);
    await expect(reason).toBeHidden();
    await button(page, 'Add').click();
    await expect(reason).toBeVisible();
    await expect(newSkill(page)).toBeFocused();
    await expect(newSkill(page)).toHaveAccessibleDescription('Enter a name. It is required.');
    await expect(names(page)).toHaveCount(0);
  }
  await expectAccessible(page);
  await page.keyboard.type('Baking');
  await expect(reason).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveCount(1);
});

test('refuses a new name that is too long and keeps the text', async ({ page }) => {
  await startMapping(page);
  const longest = 'x'.repeat(limits.nameLength);
  await newSkill(page).fill(`${longest}y`);
  await page.keyboard.press('Enter');
  await expect(page.getByText(nameTooLong)).toBeVisible();
  await expect(newSkill(page)).toHaveValue(`${longest}y`);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveText([longest]);
  await expect(page.getByText(nameTooLong)).toBeHidden();
});

test('brings back the last valid name after leaving an empty or too long one', async ({ page }) => {
  await startMapping(page);
  await addSkills(page, 'Baking');
  const longest = 'x'.repeat(limits.nameLength);
  for (const { text, reason, result } of [
    { text: '', reason: 'Enter a name. It is required.', result: oldNameReturns },
    { text: ' \u200b ', reason: 'Enter a name. It is required.', result: oldNameReturns },
    { text: `${longest}y`, reason: nameTooLong, result: nameReturns },
  ]) {
    await button(page, 'Rename: Baking').click();
    await nameField(page).fill(text);
    await expect(nameField(page)).toHaveAccessibleDescription(`${reason} ${result}`);
    await expect(nameField(page)).toHaveAttribute('aria-invalid', 'true');
    // Nobody is stopped while typing.
    await expect(nameField(page)).toHaveValue(text);
    await pressTab(page);
    await expect(nameField(page)).toBeHidden();
    await expect(names(page)).toHaveText(['Baking']);
    await expect(page.getByText(reason)).toBeHidden();
  }

  await button(page, 'Rename: Baking').click();
  await nameField(page).fill('');
  await page.keyboard.type('Selling');
  await expect(nameField(page)).toHaveAccessibleDescription('');
  await page.keyboard.press('Enter');
  await expect(names(page)).toHaveText(['Selling']);
});

test('restores the name from before renaming after emptying it letter by letter', async ({
  page,
}) => {
  await startMapping(page);
  await addSkills(page, 'Baking');
  for (const press of [
    () => page.keyboard.press('Enter'),
    () => page.keyboard.press('Escape'),
    () => pressTab(page),
  ]) {
    await button(page, 'Rename: Baking').click();
    await page.keyboard.press('End');
    for (let count = 0; count < 'Baking'.length; count += 1) await page.keyboard.press('Backspace');
    await expect(nameField(page)).toHaveValue('');
    await press();
    await expect(nameField(page)).toBeHidden();
    await expect(names(page)).toHaveText(['Baking']);
  }
  // Only the step that added the skill is left.
  await button(page, 'Undo').click();
  await expect(names(page)).toHaveCount(0);
});

test('undoes in a name field only what is there', async ({ page }) => {
  await startMapping(page);
  await addSkills(page, 'Baking', 'Selling');
  await button(page, 'Rename: Selling').click();
  for (const text of ['', 'x'.repeat(limits.nameLength + 1)]) {
    await nameField(page).fill(text);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(nameField(page)).toHaveValue('Selling');
    await expect(nameField(page)).toHaveAccessibleDescription('');
    await expect(names(page)).toHaveText(['Baking']);
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2);
  }
  // The text is the same as in the mapping now, so this undoes a step there.
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Serving');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(nameField(page)).toHaveValue('Selling');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(names(page)).toHaveText(['Baking']);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1);
});

for (const hasTouch of [false, true]) {
  test.describe(`undo while renaming, with ${hasTouch ? 'touch' : 'a mouse and shortcuts'}`, () => {
    test.use({ hasTouch, isMobile: hasTouch });

    const undoWays = {
      button: (page: Page) =>
        hasTouch ? button(page, 'Undo').tap() : button(page, 'Undo').click(),
      shortcut: (page: Page) => page.keyboard.press('ControlOrMeta+z'),
    };
    async function erase(page: Page): Promise<void> {
      await page.keyboard.press('End');
      for (let count = 0; count < 6; count += 1) await page.keyboard.press('Backspace');
      await expect(nameField(page)).toHaveValue('');
    }

    for (const way of ['button', 'shortcut'] as const) {
      test(`takes back only the refused typing with the ${way}`, async ({ page }) => {
        const undo = undoWays[way];
        await startMapping(page);
        await addSkills(page, 'A', 'Baking');
        await title(page).fill('Bakery');
        await button(page, 'Rename: Baking').click();
        await erase(page);
        await undo(page);
        await expect(nameField(page)).toHaveValue('Baking');
        await expect(nameField(page)).toBeFocused();
        await expect(nameField(page)).toHaveAccessibleDescription('');
        await expect(title(page)).toHaveValue('Bakery');

        await page.keyboard.press('End');
        await page.keyboard.type('!');
        await page.keyboard.insertText('x'.repeat(limits.nameLength));
        await expect(page.getByText(nameTooLong)).toBeVisible();
        await undo(page);
        await expect(nameField(page)).toHaveValue('Baking!');
        await expect(title(page)).toHaveValue('Bakery');

        // Nothing is refused any more, so this is the step of the typing, and then the title.
        await undo(page);
        await expect(nameField(page)).toHaveValue('Baking');
        await expect(title(page)).toHaveValue('Bakery');
        await undo(page);
        await expect(title(page)).toHaveValue('');
        await page.keyboard.press('Enter');
        await expect(names(page)).toHaveText(['A', 'Baking']);
      });
    }

    test('can undo when there is no other step, and does not redo meanwhile', async ({ page }) => {
      await openFile(page, bakery);
      const undo = button(page, 'Undo');
      const redo = button(page, 'Redo');
      await expect(undo).toHaveAttribute('aria-disabled', 'true');
      await button(page, 'Rename: Baking').click();
      await erase(page);
      await expect(undo).toHaveAttribute('aria-disabled', 'false');
      await expect(redo).toHaveAttribute('aria-disabled', 'true');
      await page.keyboard.press('ControlOrMeta+Shift+z');
      await expect(nameField(page)).toHaveValue('');
      await undoWays.button(page);
      await expect(nameField(page)).toHaveValue('Baking');
      await expect(undo).toHaveAttribute('aria-disabled', 'true');
      expectSameContent(await saveFile(page), bakery);
    });
  });
}

test('keeps the focus on a button when undo moves its skill', async ({ page }) => {
  await startMapping(page);
  await addSkills(page, 'Baking', 'Selling', 'Cleaning');
  for (const [name, order] of [
    ['Move up: Selling', ['Selling', 'Baking', 'Cleaning']],
    ['Move down: Baking', ['Selling', 'Baking', 'Cleaning']],
  ] as const) {
    await button(page, name).focus();
    await page.keyboard.press('Enter');
    await expect(names(page)).toHaveText(order);
    await page.keyboard.press('ControlOrMeta+z');
    await expect(names(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);
    await expect(button(page, name)).toBeFocused();
  }
});

test('gives the focus to the skill when undo moves it and closes its name field', async ({
  page,
}) => {
  await startMapping(page);
  await addSkills(page, 'Baking', 'Selling', 'Cleaning');
  await button(page, 'Move up: Selling').click();
  await button(page, 'Rename: Selling').click();
  await expect(nameField(page)).toBeFocused();
  await page.keyboard.press('ControlOrMeta+z');
  if (!isChromium(page)) {
    // Only Chromium tells a field that it moves. In the others the field stays open, with the focus.
    await expect(names(page)).toHaveText(['Baking', 'Cleaning']);
    await expect(nameField(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(names(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);
    await expect(nameField(page)).toBeHidden();
    await expect(button(page, 'Rename: Selling')).toBeFocused();
    return;
  }
  await expect(names(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);
  await expect(nameField(page)).toBeHidden();
  await expect(button(page, 'Selling')).toBeFocused();
});

test('forgets an emptied name when the browser goes to another part', async ({ page }) => {
  await startMapping(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Skills', exact: true }).click();
  await addSkills(page, 'Baking');
  await page.evaluate(() => (location.hash = '#levels'));
  await page.goBack();
  await button(page, 'Rename: Baking').click();
  await page.keyboard.press('Backspace');
  await page.goForward();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Levels');
  await button(page, 'Undo').click();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
});

test('leaves undo to the browser as long as a new skill has text', async ({ page }) => {
  await downloadRoute.prepare(page);
  await startMapping(page);
  await addSkills(page, 'Baking');
  await page.keyboard.type('Selling');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(newSkill(page)).not.toHaveValue('Selling');
  await expect(names(page)).toHaveText(['Baking']);

  await newSkill(page).fill('Selling');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(names(page)).toHaveText(['Baking']);
  expect(await saveFile(page)).toContain('Baking');

  await newSkill(page).fill('');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(names(page)).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(names(page)).toHaveText(['Baking']);
});

test('keeps the name field open after a double click on the pencil', async ({ page }) => {
  await startMapping(page);
  await addSkills(page, 'Baking');
  await button(page, 'Rename: Baking').dblclick();
  await expect(nameField(page)).toBeFocused();
  await page.keyboard.type('Decorating');
  await button(page, 'Rename: Decorating').click();
  await expect(nameField(page)).toBeHidden();
  await expect(names(page)).toHaveText(['Decorating']);
});

test('explains that removing has to wait, until the other action is done', async ({ page }) => {
  await pickerRoute.prepare(page);
  await page.goto('./');
  await pickerRoute.open(page, JSON.stringify(bakery), () => button(page, 'Open a file').click());
  await expect(names(page)).toHaveCount(3);
  // Saving waits for permission, until the user closes that question of the browser.
  await page.evaluate(() => {
    Object.assign(FileSystemFileHandle.prototype, {
      requestPermission: () =>
        new Promise((resolve) => addEventListener('answer', () => resolve('prompt'))),
    });
  });
  const reason = page.getByText('Nothing was changed, because another action is still running');
  const save = button(page, 'Save');
  await save.click();
  await button(page, 'Remove: Baking').click();
  await expect(reason).toBeVisible();
  await page.evaluate(() => dispatchEvent(new Event('answer')));
  await expect(reason).toBeHidden();

  // It does not come back with the next action either.
  await save.click();
  await button(page, 'Baking').click();
  await expect(reason).toBeHidden();
  await page.evaluate(() => dispatchEvent(new Event('answer')));
  await button(page, 'Remove: Baking').click();
  await expect(question(page)).toBeVisible();
});

test('stops explaining about a new skill when the user goes on in the list', async ({ page }) => {
  await startMapping(page);
  await addSkills(page, 'Baking');
  const reason = page.getByRole('main').getByRole('alert').getByText('Enter a name.');
  for (const name of ['Rename: Baking', 'Baking']) {
    await button(page, 'Add').click();
    await expect(reason).toBeVisible();
    await button(page, name).click();
    await expect(reason).toBeHidden();
    await expect(newSkill(page)).not.toHaveAttribute('aria-invalid', 'true');
  }
});

test('explains that a mapping with 200 skills is full', async ({ page }) => {
  const plan = { current: null, desired: null };
  const almostFull = createScale(
    2,
    Array.from({ length: limits.skills - 1 }, () => plan),
  );
  await openFile(page, almostFull);
  const reason = page.getByText(
    'A mapping can have at most 200 skills. Remove one first to add another.',
  );
  await addSkills(page, 'Baking');
  await expect(names(page)).toHaveCount(200);
  await expect(reason).toBeHidden();

  await page.keyboard.type('Selling');
  await page.keyboard.press('Enter');
  await expect(reason).toBeInViewport({ ratio: 1 });
  await expect(names(page)).toHaveCount(200);
  await expect(newSkill(page)).toHaveValue('Selling');
  await expect(newSkill(page)).toBeFocused();
  await expect(button(page, 'Add')).toBeEnabled();

  // After making room, the text is still there.
  await button(page, 'Remove: Baking').click();
  await expect(names(page)).toHaveCount(199);
  await expect(reason).toBeHidden();
  await button(page, 'Add').click();
  await expect(names(page).last()).toHaveText('Selling');
});

test('keeps a change when the page is loaded again right after it', async ({ page }) => {
  await startMapping(page);
  await addSkills(page, 'Baking', 'Selling');
  await page.reload();
  await expect(names(page)).toHaveText(['Baking', 'Selling']);
  await button(page, 'Move up: Selling').click();
  await page.reload();
  await expect(names(page)).toHaveText(['Selling', 'Baking']);
  await button(page, 'Rename: Baking').click();
  await page.keyboard.type('Decorating');
  await page.reload();
  await expect(names(page)).toHaveText(['Selling', 'Decorating']);
  await button(page, 'Remove: Selling').click();
  await page.reload();
  await expect(names(page)).toHaveText(['Decorating']);
});

test('does each action once for a double click or a held Enter key', async ({ page }) => {
  await startMapping(page);
  await newSkill(page).fill('Baking');
  await button(page, 'Add').dblclick();
  await expect(names(page)).toHaveText(['Baking']);
  await expect(page.getByText('Enter a name.')).toBeHidden();

  await addSkills(page, 'Selling', 'Cleaning', 'Decorating');
  await page.keyboard.type('Planning');
  for (let count = 0; count < 5; count += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(names(page)).toHaveCount(5);
  await expect(page.getByText('Enter a name.')).toBeHidden();

  await button(page, 'Remove: Baking').dblclick();
  await expect(names(page)).toHaveCount(4);
  await button(page, 'Remove: Selling').focus();
  for (let count = 0; count < 5; count += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(names(page)).toHaveText(['Cleaning', 'Decorating', 'Planning']);
});

for (const { locale, words } of [
  {
    locale: 'nl-NL',
    words: { rename: 'Hernoemen', remove: 'Verwijderen', field: 'Naam van de skill' },
  },
  {
    locale: 'en-GB',
    words: { rename: 'Rename', remove: 'Remove', field: 'Name of the skill' },
  },
]) {
  for (const width of [1440, 390, 360]) {
    test.describe(`the list of skills in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      test('is accessible and fits', async ({ page }) => {
        const longName = 'Onderhoudswerkzaamhedencoördinatie'.repeat(5);
        const skills = bakery.skills.map((skill, index) =>
          index === 0 ? { ...skill, name: longName } : skill,
        );
        await openFile(page, { ...bakery, skills });
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);

        await button(page, `${words.rename}: ${longName}`).click();
        const field = page.getByRole('textbox', { name: words.field });
        await expect(field).toBeFocused();
        await expectAccessible(page);
        await field.fill('');
        await expect(field).toHaveAttribute('aria-invalid', 'true');
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
        await page.keyboard.press('Escape');

        await button(page, `${words.remove}: ${longName}`).click();
        await expect(page.getByRole('dialog')).toContainText(longName);
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
        for (const choice of await page.getByRole('dialog').getByRole('button').all()) {
          await expect(choice).toBeInViewport({ ratio: 1 });
        }
      });
    });
  }
}

test('keeps the title of the mapping when skills change', async ({ page }) => {
  await startMapping(page);
  await title(page).fill('Bakery');
  await addSkills(page, 'Baking');
  await button(page, 'Undo').click();
  await expect(names(page)).toHaveCount(0);
  await expect(title(page)).toHaveValue('Bakery');
});
